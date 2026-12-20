import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Loader2,
  Bold,
  Italic,
  Code,
  Link,
  AlertCircle,
  Tags,
  Search,
} from 'lucide-react';
import { questionService } from '../../services/questions/question.service';
import styles from './PostQuestion.module.css';
import ui from '../../styles/pageStates.module.css';

export default function PostQuestion() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [touched, setTouched] = useState({ title: false, content: false });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCoaching, setIsCoaching] = useState(false);
  const [coachTips, setCoachTips] = useState([]);
  const [suggestedTags, setSuggestedTags] = useState([]);
  const [isTagging, setIsTagging] = useState(false);
  const [similarQuestions, setSimilarQuestions] = useState([]);
  const [submitError, setSubmitError] = useState(null);

  const textareaRef = useRef(null);

  // Debounced AI duplicate / similar question detector while typing title
  useEffect(() => {
    const trimmed = title.trim();
    if (trimmed.length < 8) {
      setSimilarQuestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await questionService.searchQuestionsSemantic(
          trimmed,
          3,
          0.35,
          'hybrid'
        );
        setSimilarQuestions(res?.data || []);
      } catch {
        // Non-blocking helper; ignore transient search errors
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [title]);

  const isTitleValid = title.trim().length >= 5 && title.trim().length <= 255;
  const isContentValid = content.trim().length >= 10;

  const insertMarkdown = (prefix, suffix = '', defaultText = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end) || defaultText;

    const replacement = `${prefix}${selected}${suffix}`;
    const nextContent =
      content.substring(0, start) + replacement + content.substring(end);

    setContent(nextContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    }, 0);
  };

  const handleGetCoach = async () => {
    if (content.trim().length < 10) {
      setTouched(prev => ({ ...prev, content: true }));
      return;
    }

    setIsCoaching(true);
    try {
      const [coachRes, tagRes] = await Promise.all([
        questionService.generateQuestionDraftCoach({
          title: title.trim(),
          content: content.trim(),
        }),
        questionService.extractQuestionTags({
          title: title.trim(),
          content: content.trim(),
        }),
      ]);
      if (coachRes.data?.tips) {
        setCoachTips(coachRes.data.tips);
      }
      if (tagRes.data?.tags) {
        setSuggestedTags(tagRes.data.tags);
      }
    } catch (err) {
      console.error('Draft coach error:', err);
    } finally {
      setIsCoaching(false);
    }
  };

  const handleSuggestTags = async () => {
    if (title.trim().length < 5 && content.trim().length < 10) return;
    setIsTagging(true);
    try {
      const res = await questionService.extractQuestionTags({
        title: title.trim(),
        content: content.trim(),
      });
      if (res.data?.tags) {
        setSuggestedTags(res.data.tags);
      }
    } catch (err) {
      console.error('Auto-tag error:', err);
    } finally {
      setIsTagging(false);
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setTouched({ title: true, content: true });
    setSubmitError(null);

    if (!isTitleValid || !isContentValid) {
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await questionService.createQuestion({
        title: title.trim(),
        content: content.trim(),
      });

      const questionHash = res.data?.questionHash;
      if (questionHash) {
        navigate(`/question/${questionHash}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('Failed to post question:', err);
      setSubmitError(
        err.response?.data?.msg ||
          err.message ||
          'Failed to post question. Please check your network and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.postQuestion}>
      <header className={styles.postQuestion__header}>
        <p className={styles.postQuestion__tag}>ASK THE COHORT</p>
        <h1 className={styles.postQuestion__title}>Publish to the forum</h1>
        <p className={styles.postQuestion__subtitle}>
          Public threads help the whole cohort. Write as if a classmate will debug
          your issue tomorrow. They only know what you put on the page.
        </p>
      </header>

      {/* Guidance Checklist Card */}
      <section className={styles.postQuestion__guideBox}>
        <h2 className={styles.postQuestion__guideTitle}>
          Write questions people can answer in one pass
        </h2>
        <p className={styles.postQuestion__guideLead}>
          Mentors volunteer their time. Give them runnable context, expected vs
          actual behavior, and a tight scope so they can reproduce the issue
          without guessing your setup.
        </p>

        <h3 className={styles.postQuestion__sectionHeader}>
          Checklist before you post
        </h3>
        <ul className={styles.postQuestion__guideList}>
          <li>
            <strong>Title as a headline</strong> that states the symptom and tech
            stack (e.g., “React 19: state resets after navigation”).
          </li>
          <li>
            <strong>Repro steps</strong> numbered, with environment (OS, browser,
            Node version) when it matters.
          </li>
          <li>
            <strong>Minimal code</strong> in fenced markdown blocks; trim unrelated
            lines so readers scan faster.
          </li>
          <li>
            <strong>Exact errors</strong> copied verbatim, including stack trace
            snippets when debugging backend routes.
          </li>
        </ul>

        <h3 className={styles.postQuestion__sectionHeader}>
          Validation rules (enforced by the form)
        </h3>
        <ul className={styles.postQuestion__guideList}>
          <li>
            <strong>Title length:</strong> Must be between 5 and 255 characters.
          </li>
          <li>
            <strong>Body length:</strong> Must contain a minimum of 10 characters
            detailing your problem.
          </li>
          <li>
            <strong>Single topic:</strong> Split unrelated bugs into separate
            threads so search and embeddings stay precise.
          </li>
        </ul>
      </section>

      {submitError && (
        <div
          className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
        >
          <AlertCircle size={18} style={{ marginBottom: 4 }} />
          <p>{submitError}</p>
        </div>
      )}

      {/* Main Post Form */}
      <form className={styles.postQuestion__formCard} onSubmit={handleSubmit}>
        <div className={styles.postQuestion__field}>
          <label htmlFor='question-title' className={styles.postQuestion__label}>
            Title
          </label>
          <p className={styles.postQuestion__labelDesc}>
            Be specific and imagine you&apos;re asking a question to another
            person.
          </p>
          <input
            id='question-title'
            type='text'
            className={`${styles.postQuestion__input} ${
              touched.title && !isTitleValid
                ? styles['postQuestion__input--error']
                : ''
            }`}
            placeholder='e.g. How do I handle state management using Context API in React?'
            value={title}
            onChange={e => setTitle(e.target.value)}
            onBlur={() => setTouched(prev => ({ ...prev, title: true }))}
          />
          {touched.title && !isTitleValid && (
            <p className={styles.postQuestion__errorText}>
              Question title must be at least 5 characters
            </p>
          )}
          {similarQuestions.length > 0 && (
            <div
              style={{
                marginTop: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                backgroundColor: '#fff7ed',
                border: '1px solid #fed7aa',
                fontSize: '0.85rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontWeight: 600,
                  color: '#c2410c',
                  marginBottom: '0.4rem',
                }}
              >
                <Search size={14} />
                <span>Similar existing discussions (check before posting):</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                {similarQuestions.map(sq => (
                  <li key={sq.questionHash} style={{ marginBottom: '0.2rem' }}>
                    <RouterLink
                      to={`/question/${sq.questionHash}`}
                      style={{ color: '#9a3412', fontWeight: 500 }}
                    >
                      {sq.title}
                    </RouterLink>{' '}
                    <span style={{ color: '#64748b' }}>
                      ({sq.answerCount || 0} answers)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={styles.postQuestion__field}>
          <label
            htmlFor='question-content'
            className={styles.postQuestion__label}
          >
            What are the details of your problem?
          </label>
          <p className={styles.postQuestion__labelDesc}>
            Introduce the problem and expand on what you put in the title.
            Minimum 10 characters.
          </p>

          <div
            className={`${styles.postQuestion__editorWrapper} ${
              touched.content && !isContentValid
                ? styles['postQuestion__editorWrapper--error']
                : ''
            }`}
          >
            <div className={styles.postQuestion__toolbar}>
              <div className={styles.postQuestion__toolbarBtns}>
                <button
                  type='button'
                  className={styles.postQuestion__toolBtn}
                  onClick={() => insertMarkdown('**', '**', 'bold text')}
                  title='Bold'
                >
                  <Bold size={15} />
                </button>
                <button
                  type='button'
                  className={styles.postQuestion__toolBtn}
                  onClick={() => insertMarkdown('*', '*', 'italic text')}
                  title='Italic'
                >
                  <Italic size={15} />
                </button>
                <button
                  type='button'
                  className={styles.postQuestion__toolBtn}
                  onClick={() => insertMarkdown('\n```javascript\n', '\n```\n', '// code here')}
                  title='Code Block'
                >
                  <Code size={15} />
                </button>
                <button
                  type='button'
                  className={styles.postQuestion__toolBtn}
                  onClick={() => insertMarkdown('[', '](https://)', 'link text')}
                  title='Link'
                >
                  <Link size={15} />
                </button>
              </div>
              <span className={styles.postQuestion__charCount}>
                {content.length} characters
              </span>
            </div>

            <textarea
              id='question-content'
              ref={textareaRef}
              className={styles.postQuestion__textarea}
              placeholder='Include all the information someone would need to answer your question... You can use Markdown to format your code!'
              value={content}
              onChange={e => setContent(e.target.value)}
              onBlur={() => setTouched(prev => ({ ...prev, content: true }))}
            />
          </div>
          {touched.content && !isContentValid && (
            <p className={styles.postQuestion__errorText}>
              Question content must be at least 10 characters
            </p>
          )}
        </div>

        {/* AI Draft Coach & Auto-Tag Trigger */}
        <div className={styles.postQuestion__aiRow}>
          <button
            type='button'
            className={styles.postQuestion__aiBtn}
            onClick={handleGetCoach}
            disabled={isCoaching || content.trim().length < 10}
          >
            {isCoaching ? (
              <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Sparkles size={14} />
            )}
            <span>AI suggestions</span>
          </button>
          <button
            type='button'
            className={styles.postQuestion__aiBtn}
            onClick={handleSuggestTags}
            disabled={isTagging || (title.trim().length < 5 && content.trim().length < 10)}
          >
            {isTagging ? (
              <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Tags size={14} />
            )}
            <span>Auto-detect topics</span>
          </button>
          <span className={styles.postQuestion__aiDesc}>
            Suggestions only. You still choose what to post.
          </span>
        </div>

        {suggestedTags.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              Detected Topics:
            </span>
            {suggestedTags.map(tag => (
              <span
                key={tag}
                style={{
                  backgroundColor: '#f1f5f9',
                  color: '#334155',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  border: '1px solid #cbd5e1',
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {coachTips.length > 0 && (
          <div className={styles.postQuestion__aiFeedback}>
            <p className={styles.postQuestion__aiFeedbackTitle}>
              <Sparkles size={14} />
              AI Draft Coach Tips
            </p>
            <ul className={styles.postQuestion__aiFeedbackList}>
              {coachTips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Form Actions */}
        <div className={styles.postQuestion__actions}>
          <button
            type='button'
            className={styles.postQuestion__cancelBtn}
            onClick={() => navigate('/dashboard')}
          >
            Cancel
          </button>
          <button
            type='submit'
            className={styles.postQuestion__submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  size={16}
                  style={{ animation: 'spin 1s linear infinite' }}
                />
                <span>Posting...</span>
              </>
            ) : (
              <>
                <span>Post Question</span>
                <Send size={16} />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
