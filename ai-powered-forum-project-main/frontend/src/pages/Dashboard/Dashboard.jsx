import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  PenSquare,
  BarChart2,
  BookOpen,
  MessageSquare,
  Sparkles,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { questionService } from '../../services/questions/question.service';
import { timeAgo, isAuthoredByUser } from '../../lib/utils';
import styles from './Dashboard.module.css';
import ui from '../../styles/pageStates.module.css';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const keywordQuery = searchParams.get('q') || '';
  const semanticQuery = searchParams.get('semantic') || '';

  useEffect(() => {
    let isMounted = true;

    async function fetchQuestions() {
      setIsLoading(true);
      setError(null);
      try {
        let result;
        if (semanticQuery.trim()) {
          result = await questionService.searchQuestionsSemantic(
            semanticQuery.trim()
          );
        } else if (keywordQuery.trim()) {
          result = await questionService.getQuestions({
            search: keywordQuery.trim(),
          });
        } else {
          result = await questionService.getQuestions();
        }

        if (isMounted) {
          setQuestions(result.data || []);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error fetching questions:', err);
          setError(
            err.response?.data?.msg ||
              err.message ||
              'Failed to load discussion questions. Please try again.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, [keywordQuery, semanticQuery]);

  const firstName = user?.firstName?.trim();
  const welcomeLine = firstName
    ? `Good to see you, ${firstName}.`
    : 'Welcome to the forum.';

  // Statistics calculation
  const totalQuestions = questions.length;
  const totalReplies = questions.reduce(
    (sum, q) => sum + (q.answerCount || 0),
    0
  );
  const unansweredCount = questions.filter(
    q => (q.answerCount || 0) === 0
  ).length;
  const userQuestionsCount = questions.filter(q =>
    isAuthoredByUser(q, user)
  ).length;

  const getPillLabel = () => {
    if (semanticQuery) return 'AI SIMILARITY MATCHES';
    if (keywordQuery) return 'KEYWORD RESULTS';
    return 'NEWEST THREADS';
  };

  const getInitials = (author) => {
    if (!author) return '??';
    const first = author.firstName?.[0] || '';
    const last = author.lastName?.[0] || '';
    return `${first}${last}`.toUpperCase() || 'U';
  };

  return (
    <div className={styles.dashboard}>
      {/* Forum Home Hero Card */}
      <section className={styles.dashboard__hero}>
        <p className={styles.dashboard__eyebrow}>FORUM HOME</p>
        <h1 className={styles.dashboard__title}>{welcomeLine}</h1>
        <p className={styles.dashboard__subtitle}>
          Start a topic, revisit your own threads, or skim the live feed. Search
          above works from any page once you are back on Home.
        </p>

        {/* Quick Action Navigation Cards */}
        <div className={styles.dashboard__actions}>
          <div
            className={styles.dashboard__actionCard}
            onClick={() => navigate('/questions/ask')}
            role='button'
            tabIndex={0}
          >
            <div className={styles.dashboard__actionIcon}>
              <PenSquare size={18} />
            </div>
            <div className={styles.dashboard__actionContent}>
              <p className={styles.dashboard__actionTitle}>New question</p>
              <p className={styles.dashboard__actionDesc}>
                Share context, errors, and what you already tried
              </p>
            </div>
          </div>

          <div
            className={styles.dashboard__actionCard}
            onClick={() => navigate('/my-questions')}
            role='button'
            tabIndex={0}
          >
            <div className={styles.dashboard__actionIcon}>
              <BarChart2 size={18} />
            </div>
            <div className={styles.dashboard__actionContent}>
              <p className={styles.dashboard__actionTitle}>Your topics</p>
              <p className={styles.dashboard__actionDesc}>
                Filtered list of threads you authored
              </p>
            </div>
          </div>

          <div
            className={styles.dashboard__actionCard}
            onClick={() => navigate('/rag-documents')}
            role='button'
            tabIndex={0}
          >
            <div className={styles.dashboard__actionIcon}>
              <BookOpen size={18} />
            </div>
            <div className={styles.dashboard__actionContent}>
              <p className={styles.dashboard__actionTitle}>Knowledge base</p>
              <p className={styles.dashboard__actionDesc}>
                Course library, uploads, and retrieval-backed context for threads
              </p>
            </div>
          </div>
        </div>

        {/* Statistics Bar */}
        <p className={styles.dashboard__statsDesc}>
          Figures below describe the newest threads in this feed (up to 100 from
          the API).
        </p>
        <div className={styles.dashboard__statsGrid}>
          <div className={styles.dashboard__statCard}>
            <p className={styles.dashboard__statLabel}>Questions</p>
            <p className={styles.dashboard__statNumber}>{totalQuestions}</p>
          </div>
          <div className={styles.dashboard__statCard}>
            <p className={styles.dashboard__statLabel}>Replies</p>
            <p className={styles.dashboard__statNumber}>{totalReplies}</p>
          </div>
          <div className={styles.dashboard__statCard}>
            <p className={styles.dashboard__statLabel}>Unanswered</p>
            <p className={styles.dashboard__statNumber}>{unansweredCount}</p>
          </div>
          <div className={styles.dashboard__statCard}>
            <p className={styles.dashboard__statLabel}>Yours</p>
            <p className={styles.dashboard__statNumber}>{userQuestionsCount}</p>
          </div>
        </div>
      </section>

      {/* Discussion Feed */}
      <section className={styles.dashboard__feed}>
        <div className={styles.dashboard__feedHeader}>
          <div className={styles.dashboard__feedTitleBlock}>
            <h2 className={styles.dashboard__feedTitle}>Discussion feed</h2>
            <p className={styles.dashboard__feedSubtitle}>
              Your threads use a slim left accent in this list.
            </p>
          </div>
          <span className={styles.dashboard__feedPill}>
            {semanticQuery && <Sparkles size={12} />}
            {getPillLabel()}
          </span>
        </div>

        {isLoading ? (
          <div
            className={`${ui.pageStates__message} ${ui['pageStates__message--loading']}`}
          >
            <Loader2
              size={24}
              style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }}
            />
            <p>Loading questions…</p>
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
          >
            <p>No questions found. Be the first to ask!</p>
          </div>
        ) : (
          <div className={styles.dashboard__feedList}>
            {questions.map(q => {
              const isMine = isAuthoredByUser(q, user);
              const authorName = isMine
                ? 'You'
                : `${q.author?.firstName || ''} ${q.author?.lastName || ''}`.trim() ||
                  'Learner';

              return (
                <div
                  key={q.id || q.questionHash}
                  className={`${styles.dashboard__questionCard} ${
                    isMine ? styles['dashboard__questionCard--yours'] : ''
                  }`}
                  onClick={() => navigate(`/question/${q.questionHash}`)}
                  role='button'
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter')
                      navigate(`/question/${q.questionHash}`);
                  }}
                >
                  <div
                    className={`${styles.dashboard__avatar} ${
                      isMine ? styles['dashboard__avatar--you'] : ''
                    }`}
                  >
                    {getInitials(q.author)}
                  </div>

                  <div className={styles.dashboard__cardBody}>
                    <div className={styles.dashboard__cardTop}>
                      <h3 className={styles.dashboard__questionTitle}>
                        {q.title}
                      </h3>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        {q.score != null && (
                          <span className={styles.dashboard__scoreBadge}>
                            {(q.score * 100).toFixed(0)}% match
                          </span>
                        )}
                        {isMine && (
                          <span className={styles.dashboard__yoursBadge}>
                            YOURS
                          </span>
                        )}
                      </div>
                    </div>

                    <p className={styles.dashboard__contentPreview}>
                      {q.content?.replace(/[#*`_]/g, '')}
                    </p>

                    <div className={styles.dashboard__meta}>
                      <span className={styles.dashboard__replies}>
                        <MessageSquare size={14} />
                        {q.answerCount || 0} replies
                      </span>
                      <span>•</span>
                      <span>{timeAgo(q.createdAt)}</span>
                      <span>•</span>
                      <span className={styles.dashboard__author}>
                        by {authorName}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
