import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MessageSquare, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { questionService } from '../../services/questions/question.service';
import { timeAgo } from '../../lib/utils';
import styles from './MyQuestions.module.css';
import ui from '../../styles/pageStates.module.css';

export default function MyQuestions() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function fetchMyQuestions() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await questionService.getQuestions({ mine: true });
        if (isMounted) {
          setQuestions(res.data || []);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error fetching my questions:', err);
          setError(
            err.response?.data?.msg ||
              err.message ||
              'Failed to load your questions.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchMyQuestions();

    return () => {
      isMounted = false;
    };
  }, []);

  const getInitials = () => {
    const first = user?.firstName?.[0] || '';
    const last = user?.lastName?.[0] || '';
    return `${first}${last}`.toUpperCase() || 'ME';
  };

  return (
    <div className={styles.myQuestions}>
      {/* Hero Workspace Header */}
      <section className={styles.myQuestions__hero}>
        <div className={styles.myQuestions__heroCopy}>
          <p className={styles.myQuestions__eyebrow}>YOUR WORKSPACE</p>
          <h1 className={styles.myQuestions__title}>Your topics</h1>
          <p className={styles.myQuestions__subtitle}>
            Only questions you created. Open one to read answers or add
            follow-ups. Rows use the same left accent as your threads on Home.
          </p>
        </div>

        <button
          type='button'
          className={styles.myQuestions__newBtn}
          onClick={() => navigate('/questions/ask')}
        >
          <Plus size={16} />
          <span>New question</span>
        </button>
      </section>

      {/* Questions List */}
      <section className={styles.myQuestions__feed}>
        {isLoading ? (
          <div
            className={`${ui.pageStates__message} ${ui['pageStates__message--loading']}`}
          >
            <Loader2
              size={24}
              style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }}
            />
            <p>Loading your questions…</p>
          </div>
        ) : error ? (
          <div
            className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
          >
            <AlertCircle size={20} style={{ marginBottom: 6 }} />
            <p>{error}</p>
          </div>
        ) : questions.length === 0 ? (
          <div
            className={`${ui.pageStates__message} ${ui['pageStates__message--empty']}`}
            style={{ textAlign: 'center' }}
          >
            <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              You haven&apos;t asked any questions yet.
            </p>
            <p style={{ fontSize: 'var(--text-xs)', marginTop: 4, marginBottom: 16 }}>
              Ask a question to get guidance from instructors and classmates.
            </p>
            <button
              type='button'
              className={styles.myQuestions__newBtn}
              onClick={() => navigate('/questions/ask')}
              style={{ margin: '0 auto' }}
            >
              <Plus size={14} />
              <span>Ask your first question</span>
            </button>
          </div>
        ) : (
          <div className={styles.myQuestions__feedList}>
            {questions.map(q => (
              <div
                key={q.id || q.questionHash}
                className={styles.myQuestions__questionCard}
                onClick={() => navigate(`/question/${q.questionHash}`)}
                role='button'
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter')
                    navigate(`/question/${q.questionHash}`);
                }}
              >
                <div className={styles.myQuestions__avatar}>
                  {getInitials()}
                </div>

                <div className={styles.myQuestions__cardBody}>
                  <div className={styles.myQuestions__cardTop}>
                    <h3 className={styles.myQuestions__questionTitle}>
                      {q.title}
                    </h3>
                    <span className={styles.myQuestions__yoursBadge}>
                      YOURS
                    </span>
                  </div>

                  <p className={styles.myQuestions__contentPreview}>
                    {q.content?.replace(/[#*`_]/g, '')}
                  </p>

                  <div className={styles.myQuestions__meta}>
                    <span className={styles.myQuestions__replies}>
                      <MessageSquare size={14} />
                      {q.answerCount || 0} replies
                    </span>
                    <span>•</span>
                    <span>{timeAgo(q.createdAt)}</span>
                    <span>•</span>
                    <span>by You</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
