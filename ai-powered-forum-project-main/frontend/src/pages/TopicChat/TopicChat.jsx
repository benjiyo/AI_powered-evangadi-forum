import { useState, useEffect, useRef } from 'react';
import { Hash, Plus, Send, MessageCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { chatService } from '../../services/chat/chat.service';
import { resolveAvatarUrl, timeAgo } from '../../lib/utils';
import styles from './TopicChat.module.css';

export default function TopicChat() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);

  const messagesEndRef = useRef(null);

  const activeRoom = rooms.find(r => r.id === activeRoomId) || null;

  useEffect(() => {
    let mounted = true;
    chatService
      .listRooms()
      .then(data => {
        if (!mounted) return;
        setRooms(data);
        if (data.length > 0) {
          setActiveRoomId(prev => prev || data[0].id);
        }
      })
      .catch(err => {
        if (mounted) {
          setError(
            err.response?.data?.message || 'Unable to load chat topics.'
          );
        }
      })
      .finally(() => {
        if (mounted) setLoadingRooms(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!activeRoomId) return;
    let mounted = true;

    const loadMessages = async () => {
      try {
        const { messages: data } = await chatService.getMessages(activeRoomId);
        if (mounted) {
          setMessages(data);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err.response?.data?.message || 'Unable to load messages.'
          );
        }
      }
    };

    loadMessages();
    const interval = setInterval(loadMessages, 3500);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [activeRoomId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendMessage = async e => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !activeRoomId || sending) return;

    setSending(true);
    setError(null);
    try {
      const created = await chatService.sendMessage(activeRoomId, trimmed);
      setMessages(prev => [...prev, created]);
      setMessageText('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleCreateRoom = async e => {
    e.preventDefault();
    if (newRoomName.trim().length < 3) return;
    setCreatingRoom(true);
    setError(null);
    try {
      const created = await chatService.createRoom({
        name: newRoomName.trim(),
        description: newRoomDesc.trim(),
      });
      setRooms(prev => [...prev, created]);
      setActiveRoomId(created.id);
      setNewRoomName('');
      setNewRoomDesc('');
      setShowNewRoom(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create topic.');
    } finally {
      setCreatingRoom(false);
    }
  };

  return (
    <div className={styles.chat}>
      <aside className={styles.chat__rooms}>
        <div className={styles.chat__roomsHeader}>
          <h3 className={styles.chat__roomsTitle}>Topics</h3>
          <button
            type='button'
            onClick={() => setShowNewRoom(v => !v)}
            className={styles.chat__newRoomBtn}
            title='Create a new topic'
          >
            <Plus size={16} />
          </button>
        </div>

        {showNewRoom && (
          <form onSubmit={handleCreateRoom} className={styles.chat__newRoomForm}>
            <input
              type='text'
              value={newRoomName}
              onChange={e => setNewRoomName(e.target.value)}
              placeholder='Topic name (e.g. Vascular)'
              className={styles.chat__input}
              required
              minLength={3}
              maxLength={120}
            />
            <input
              type='text'
              value={newRoomDesc}
              onChange={e => setNewRoomDesc(e.target.value)}
              placeholder='Short description (optional)'
              className={styles.chat__input}
              maxLength={500}
            />
            <button
              type='submit'
              disabled={creatingRoom}
              className={styles.chat__createBtn}
            >
              {creatingRoom ? 'Creating…' : 'Create Topic'}
            </button>
          </form>
        )}

        <div className={styles.chat__roomList}>
          {loadingRooms ? (
            <p className={styles.chat__empty}>Loading topics…</p>
          ) : rooms.length === 0 ? (
            <p className={styles.chat__empty}>No topics yet.</p>
          ) : (
            rooms.map(room => (
              <button
                key={room.id}
                type='button'
                onClick={() => setActiveRoomId(room.id)}
                className={`${styles.chat__roomItem} ${
                  room.id === activeRoomId ? styles['chat__roomItem--active'] : ''
                }`}
              >
                <Hash size={16} />
                <div className={styles.chat__roomMeta}>
                  <span className={styles.chat__roomName}>{room.name}</span>
                  {room.description && (
                    <span className={styles.chat__roomDesc}>
                      {room.description}
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      <section className={styles.chat__main}>
        <header className={styles.chat__header}>
          <div className={styles.chat__headerTitle}>
            <MessageCircle size={18} />
            <div>
              <h3>{activeRoom ? activeRoom.name : 'Select a topic'}</h3>
              {activeRoom?.description && <p>{activeRoom.description}</p>}
            </div>
          </div>
        </header>

        {error && <div className={styles.chat__error}>{error}</div>}

        <div className={styles.chat__messages}>
          {messages.length === 0 ? (
            <div className={styles.chat__emptyState}>
              <p>No messages in this topic yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map(msg => {
              const isMine = String(msg.sender?.id) === String(user?.id);
              return (
                <div
                  key={msg.id}
                  className={`${styles.chat__message} ${
                    isMine ? styles['chat__message--mine'] : ''
                  }`}
                >
                  <img
                    src={resolveAvatarUrl(msg.sender)}
                    alt={`${msg.sender?.firstName || 'User'}`}
                    className={styles.chat__msgAvatar}
                    referrerPolicy='no-referrer'
                  />
                  <div className={styles.chat__msgBody}>
                    <div className={styles.chat__msgHeader}>
                      <span className={styles.chat__msgSender}>
                        {msg.sender?.firstName} {msg.sender?.lastName}
                      </span>
                      {msg.sender?.role === 'admin' && (
                        <span className={styles.chat__adminTag}>Admin</span>
                      )}
                      <span className={styles.chat__msgTime}>
                        {timeAgo(msg.createdAt)}
                      </span>
                    </div>
                    <p className={styles.chat__msgText}>{msg.content}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className={styles.chat__composer}>
          <input
            type='text'
            value={messageText}
            onChange={e => setMessageText(e.target.value)}
            placeholder={
              activeRoom
                ? `Message #${activeRoom.name}…`
                : 'Select a topic to chat…'
            }
            disabled={!activeRoomId || sending}
            className={styles.chat__composerInput}
            maxLength={2000}
          />
          <button
            type='submit'
            disabled={!activeRoomId || !messageText.trim() || sending}
            className={styles.chat__sendBtn}
          >
            <Send size={16} />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
