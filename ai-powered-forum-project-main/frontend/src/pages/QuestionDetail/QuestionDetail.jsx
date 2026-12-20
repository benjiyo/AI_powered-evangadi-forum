import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Share2,
  MessageSquare,
  Sparkles,
  Loader2,
  Bold,
  Italic,
  Code,
  Link,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { questionService } from '../../services/questions/question.service';
import { answerService } from '../../services/answers/answer.service';
import { isAuthoredByUser } from '../../lib/utils';
import RagAnswerBody from '../../components/RagAnswerBody/RagAnswerBody';
import styles from './QuestionDetail.module.css';
import ui from '../../styles/pageStates.module.css';

export default function QuestionDetail() {
  const params = useParams();
  const questionHash = params.questionHash || params.id;
  const navigate = useNavigate();
  const { user } = useAuth();

  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [similarQuestions, setSimilarQuestions] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // New Answer State
  const [answerContent, setAnswerContent] = useState('');
  const [answerTouched, setAnswerTouched] = useState(false);
  const [isPostingAnswer, setIsPostingAnswer] = useState(false);
  const [answerPostError, setAnswerPostError] = useState(null);

  // AI Fit State
  const [isAssessingFit, setIsAssessingFit] = useState(false);
  const [fitResult, setFitResult] = useState(null);

  // AI Thread Summary State
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [threadSummary, setThreadSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(null);

  // Share button state
  const [copiedShare, setCopiedShare] = useState(false);

  const answerTextareaRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      if (!questionHash) return;
      setIsLoading(true);
      setError(null);

      try {
        const res = await questionService.getSingleQuestion(questionHash);
        if (!isMounted) return;

        setQuestion(res.question);
        setAnswers(res.answers || []);

        // Load similar questions
        try {
          const simRes = await questionService.getSimilarQuestions(questionHash, 5);
          if (isMounted) {
            setSimilarQuestions(simRes.data || []);
          }
        } catch (simErr) {
          console.warn('Could not load similar questions:', simErr.message);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error fetching question:', err);
          setError(
            err.response?.data?.msg ||
              err.message ||
              'Question not found or server error.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [questionHash]);

  const insertAnswerMarkdown = (prefix, suffix = '', defaultText = '') => {
    const textarea = answerTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = answerContent.substring(start, end) || defaultText;

    const replacement = `${prefix}${selected}${suffix}`;
    const nextContent =
      answerContent.substring(0, start) + replacement + answerContent.substring(end);

    setAnswerContent(nextContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    }, 0);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(false);
    }
  };

  const handleAssessFit = async () => {
    if (answerContent.trim().length < 20) {
      setAnswerTouched(true);
      return;
    }

    setIsAssessingFit(true);
    try {
      const res = await questionService.assessAnswerFit(
        questionHash,
        answerContent.trim()
      );
      if (res.data) {
        setFitResult(res.data);
      }
    } catch (err) {
      console.error('Answer fit error:', err);
    } finally {
      setIsAssessingFit(false);
    }
  };

  const handlePostAnswer = async e => {
    e.preventDefault();
    setAnswerTouched(true);
    setAnswerPostError(null);

    if (answerContent.trim().length < 20) {
      return;
    }

    setIsPostingAnswer(true);
    try {
      const res = await answerService.postAnswer(
        question.id,
        answerContent.trim()
      );
      if (res.data) {
        setAnswers(prev => [...prev, res.data]);
        setAnswerContent('');
        setAnswerTouched(false);
        setFitResult(null);
      }
    } catch (err) {
      console.error('Failed to post answer:', err);
      setAnswerPostError(
        err.response?.data?.msg ||
          err.message ||
          'Failed to post answer. Please try again.'
      );
    } finally {
      setIsPostingAnswer(false);
    }
  };

  const handleSummarizeThread = async () => {
    if (!questionHash) return;
    setIsSummarizing(true);
    setSummaryError(null);
    try {
      const res = await questionService.getQuestionSummary(questionHash);
      if (res?.data) {
        setThreadSummary(res.data);
      }
    } catch (err) {
      setSummaryError(err.response?.data?.msg || 'Could not generate AI thread summary.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const getInitials = author => {
    if (!author) return '??';
    const first = author.firstName?.[0] || '';
    const last = author.lastName?.[0] || '';
    return `${first}${last}`.toUpperCase() || 'U';
  };

  const formatDate = dateInput => {
    if (!dateInput) return '';
    try {
      return new Date(dateInput).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  if (isLoading) {
    return (
      <div className={`${ui.pageStates__message} ${ui['pageStates__message--loading']}`}>
        <Loader2 size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }} />
        <p>Loading discussion…</p>
      </div>
    );
  }

  if (error || !question) {
    return (
      <div className={styles.questionDetail}>
        <button
          type='button'
          className={styles.questionDetail__backBtn}
          onClick={() => navigate('/dashboard')}
        >
          <ArrowLeft size={16} />
          <span>Back to feed</span>
        </button>
        <div className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}>
          <AlertCircle size={20} style={{ marginBottom: 6 }} />
          <p>{error || 'Question could not be found.'}</p>
        </div>
      </div>
    );
  }

  const isAuthor = isAuthoredByUser(question, user);

  return (
    <div className={styles.questionDetail}>
      <button
        type='button'
        className={styles.questionDetail__backBtn}
        onClick={() => navigate('/dashboard')}
      >
        <ArrowLeft size={16} />
        <span>Back to feed</span>
      </button>

      <div className={styles.questionDetail__layout}>
        {/* Main Discussion Column */}
        <div className={styles.questionDetail__main}>
          {/* Question Card */}
          <article className={styles.questionDetail__card}>
            <div className={styles.questionDetail__authorHeader}>
              <div
                className={`${styles.questionDetail__avatar} ${
                  isAuthor ? styles['questionDetail__avatar--you'] : ''
                }`}
              >
                {getInitials(question.author)}
              </div>
              <div className={styles.questionDetail__authorMeta}>
                <p className={styles.questionDetail__authorName}>
                  {question.author?.firstName} {question.author?.lastName}
                </p>
                <p className={styles.questionDetail__date}>
                  Posted {formatDate(question.createdAt)}
                </p>
              </div>
            </div>

            <h1 className={styles.questionDetail__title}>{question.title}</h1>

            <div className={styles.questionDetail__body}>
              <RagAnswerBody>{question.content}</RagAnswerBody>
            </div>

            <div className={styles.questionDetail__cardFooter}>
              <button
                type='button'
                className={styles.questionDetail__actionBtn}
                onClick={handleShare}
                title='Copy link to question'
              >
                {copiedShare ? (
                  <>
                    <Check size={14} style={{ color: '#10b981' }} />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 size={14} />
                    <span>Share</span>
                  </>
                )}
              </button>

              <div className={styles.questionDetail__actionBtn}>
                <MessageSquare size={14} />
                <span>
                  {answers.length} Answer{answers.length !== 1 ? 's' : ''}
                </span>
              </div>

              <button
                type='button'
                className={styles.questionDetail__actionBtn}
                onClick={handleSummarizeThread}
                disabled={isSummarizing}
                style={{
                  marginLeft: 'auto',
                  color: '#c2410c',
                  borderColor: '#fed7aa',
                  backgroundColor: '#fff7ed',
                }}
              >
                {isSummarizing ? (
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{threadSummary ? 'Refresh AI Summary' : 'AI Thread Summary'}</span>
              </button>
            </div>
          </article>

          {summaryError && (
            <div className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}>
              <p>{summaryError}</p>
            </div>
          )}

          {threadSummary && (
            <section
              style={{
                background: 'linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)',
                border: '1px solid #fed7aa',
                borderRadius: '12px',
                padding: '1.25rem',
                marginBottom: '1.5rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: 700,
                  color: '#c2410c',
                  marginBottom: '0.65rem',
                  fontSize: '0.95rem',
                }}
              >
                <Sparkles size={16} />
                <span>AI Thread Digest</span>
              </div>
              <p style={{ margin: '0 0 0.65rem', color: '#1e293b', fontSize: '0.92rem', lineHeight: 1.5 }}>
                <strong>Problem:</strong> {threadSummary.summary}
              </p>
              <p style={{ margin: '0 0 0.75rem', color: '#1e293b', fontSize: '0.92rem', lineHeight: 1.5 }}>
                <strong>Consensus Solution:</strong> {threadSummary.consensusSolution}
              </p>
              {Array.isArray(threadSummary.keyTakeaways) && threadSummary.keyTakeaways.length > 0 && (
                <div>
                  <strong style={{ fontSize: '0.85rem', color: '#475569' }}>Key Takeaways:</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', color: '#334155', fontSize: '0.88rem' }}>
                    {threadSummary.keyTakeaways.map((item, i) => (
                      <li key={i} style={{ marginBottom: '0.2rem' }}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Answers Section */}
          <section className={styles.questionDetail__answersSection}>
            <h2 className={styles.questionDetail__answersTitle}>
              Community Answers ({answers.length})
            </h2>

            {answers.length === 0 ? (
              <div
                className={`${ui.pageStates__message} ${ui['pageStates__message--empty']}`}
                style={{ textAlign: 'center' }}
              >
                <MessageSquare
                  size={28}
                  style={{ color: 'var(--text-tertiary)', marginBottom: 8 }}
                />
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  Be the first to help!
                </p>
                <p style={{ fontSize: 'var(--text-xs)', marginTop: 4 }}>
                  This question is waiting for an expert like you. Share your
                  knowledge and earn reputation points.
                </p>
              </div>
            ) : (
              answers.map(ans => (
                <div key={ans.id} className={styles.questionDetail__answerCard}>
                  <div className={styles.questionDetail__authorHeader}>
                    <div className={styles.questionDetail__avatar}>
                      {getInitials(ans.author)}
                    </div>
                    <div className={styles.questionDetail__authorMeta}>
                      <p className={styles.questionDetail__authorName}>
                        {ans.author?.firstName} {ans.author?.lastName}
                      </p>
                      <p className={styles.questionDetail__date}>
                        {formatDate(ans.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.questionDetail__body}>
                    <RagAnswerBody>{ans.content}</RagAnswerBody>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Contribute an answer (Hidden if viewing own question) */}
          {!isAuthor && (
            <section className={styles.questionDetail__contributeCard}>
              <h3 className={styles.questionDetail__contributeTitle}>
                Contribute an answer
              </h3>

              {answerPostError && (
                <div
                  className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
                  style={{ margin: 0, padding: '0.75rem 1rem' }}
                >
                  <p>{answerPostError}</p>
                </div>
              )}

              <form onSubmit={handlePostAnswer}>
                <div
                  className={`${styles.questionDetail__editorWrapper} ${
                    answerTouched && answerContent.trim().length < 20
                      ? styles['questionDetail__editorWrapper--error']
                      : ''
                  }`}
                >
                  <div className={styles.questionDetail__toolbar}>
                    <div className={styles.questionDetail__toolbarBtns}>
                      <button
                        type='button'
                        className={styles.questionDetail__toolBtn}
                        onClick={() => insertAnswerMarkdown('**', '**', 'bold text')}
                        title='Bold'
                      >
                        <Bold size={15} />
                      </button>
                      <button
                        type='button'
                        className={styles.questionDetail__toolBtn}
                        onClick={() => insertAnswerMarkdown('*', '*', 'italic text')}
                        title='Italic'
                      >
                        <Italic size={15} />
                      </button>
                      <button
                        type='button'
                        className={styles.questionDetail__toolBtn}
                        onClick={() =>
                          insertAnswerMarkdown(
                            '\n```javascript\n',
                            '\n```\n',
                            '// your code here'
                          )
                        }
                        title='Code Block'
                      >
                        <Code size={15} />
                      </button>
                      <button
                        type='button'
                        className={styles.questionDetail__toolBtn}
                        onClick={() =>
                          insertAnswerMarkdown('[', '](https://)', 'link title')
                        }
                        title='Link'
                      >
                        <Link size={15} />
                      </button>
                    </div>
                    <span className={styles.questionDetail__charCount}>
                      {answerContent.length} characters
                    </span>
                  </div>

                  <textarea
                    ref={answerTextareaRef}
                    className={styles.questionDetail__textarea}
                    placeholder='Type your answer here... You can use Markdown to format your code!'
                    value={answerContent}
                    onChange={e => setAnswerContent(e.target.value)}
                    onBlur={() => setAnswerTouched(true)}
                  />
                </div>

                {answerTouched && answerContent.trim().length < 20 && (
                  <p
                    style={{
                      color: 'var(--error)',
                      fontSize: 'var(--text-xs)',
                      marginTop: 4,
                    }}
                  >
                    Answer must be at least 20 characters long
                  </p>
                )}

                {fitResult && (
                  <div
                    className={`${styles.questionDetail__fitResult} ${
                      styles[`questionDetail__fitResult--${fitResult.level}`]
                    }`}
                    style={{ marginTop: 'var(--spacing-md)' }}
                  >
                    <p className={styles.questionDetail__fitLevel}>
                      Answer Fit: {fitResult.level}
                    </p>
                    <p className={styles.questionDetail__fitNote}>
                      {fitResult.note}
                    </p>
                  </div>
                )}

                <div className={styles.questionDetail__contributeBottom}>
                  <div className={styles.questionDetail__fitRow}>
                    <button
                      type='button'
                      className={styles.questionDetail__fitBtn}
                      onClick={handleAssessFit}
                      disabled={isAssessingFit || answerContent.trim().length < 20}
                    >
                      {isAssessingFit ? (
                        <Loader2
                          size={14}
                          style={{ animation: 'spin 1s linear infinite' }}
                        />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      <span>Check draft fit</span>
                    </button>
                    <span className={styles.questionDetail__fitDesc}>
                      Relevance only. Not grading correctness. You need at least 20
                      characters.
                    </span>
                  </div>

                  <button
                    type='submit'
                    className={styles.questionDetail__postBtn}
                    disabled={isPostingAnswer}
                  >
                    {isPostingAnswer ? (
                      <>
                        <Loader2
                          size={14}
                          style={{ animation: 'spin 1s linear infinite' }}
                        />
                        <span>Posting...</span>
                      </>
                    ) : (
                      <span>Post Your Answer</span>
                    )}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>

        {/* Sidebar: Related Questions */}
        <aside className={styles.questionDetail__sidebar}>
          <div className={styles.questionDetail__relatedCard}>
            <h3 className={styles.questionDetail__relatedTitle}>
              Related Questions
            </h3>

            {similarQuestions.length === 0 ? (
              <p
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-tertiary)',
                }}
              >
                No related questions found yet.
              </p>
            ) : (
              <div className={styles.questionDetail__relatedList}>
                {similarQuestions.map(sim => (
                  <div
                    key={sim.id || sim.questionHash}
                    className={styles.questionDetail__relatedItem}
                    onClick={() => navigate(`/question/${sim.questionHash}`)}
                    role='button'
                    tabIndex={0}
                  >
                    <h4 className={styles.questionDetail__relatedItemTitle}>
                      {sim.title}
                    </h4>
                    <div className={styles.questionDetail__relatedItemMeta}>
                      <span>
                        {sim.author?.firstName} {sim.author?.lastName}
                      </span>
                      <span>{formatDate(sim.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
