import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Search,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { ragService } from '../../services/rag/rag.service';
import RagAnswerBody from '../../components/RagAnswerBody/RagAnswerBody';
import styles from './RagDocuments.module.css';
import ui from '../../styles/pageStates.module.css';

export default function RagDocuments() {
  const [documents, setDocuments] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [docsError, setDocsError] = useState(null);

  // Upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const fileInputRef = useRef(null);

  // Active document state
  const [activeDoc, setActiveDoc] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState(null);

  // AI Ask state
  const [askQuery, setAskQuery] = useState('');
  const [askAllDocs, setAskAllDocs] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [askResponse, setAskResponse] = useState(null);
  const [askError, setAskError] = useState(null);

  const fetchDocs = async () => {
    setIsLoadingDocs(true);
    setDocsError(null);
    try {
      const res = await ragService.listDocuments();
      const docs = res.data || [];
      setDocuments(docs);
      if (docs.length > 0 && !activeDoc) {
        setActiveDoc(docs[0]);
      }
    } catch (err) {
      console.error('Failed to list documents:', err);
      setDocsError(
        err.response?.data?.msg ||
          err.message ||
          'Failed to load documents.'
      );
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  // When activeDoc changes, load PDF preview
  useEffect(() => {
    let currentBlobUrl = null;

    async function loadPdfBlob() {
      if (!activeDoc || activeDoc.status !== 'ready') {
        setPdfBlobUrl(null);
        return;
      }

      setIsLoadingPdf(true);
      try {
        const url = await ragService.fetchPdfObjectUrl(activeDoc.document_id);
        currentBlobUrl = url;
        setPdfBlobUrl(url);
      } catch (err) {
        console.warn('Could not load PDF object URL:', err.message);
        setPdfBlobUrl(null);
      } finally {
        setIsLoadingPdf(false);
      }
    }

    setSearchResults([]);
    setAskResponse(null);
    setSearchError(null);
    setAskError(null);

    loadPdfBlob();

    return () => {
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
      }
    };
  }, [activeDoc?.document_id, activeDoc?.status]);

  const handleFileSelect = e => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUploadError(null);
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const res = await ragService.uploadPdf(selectedFile);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      const newDoc = res.data;
      setDocuments(prev => [newDoc, ...prev]);
      setActiveDoc(newDoc);
    } catch (err) {
      console.error('Failed to upload PDF:', err);
      setUploadError(
        err.response?.data?.msg ||
          err.message ||
          'Failed to upload PDF. Please check file size and format.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (docId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this document?')) {
      return;
    }

    try {
      await ragService.deleteDocument(docId);
      setDocuments(prev => prev.filter(d => d.document_id !== docId));
      if (activeDoc?.document_id === docId) {
        const remaining = documents.filter(d => d.document_id !== docId);
        setActiveDoc(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (err) {
      console.error('Failed to delete document:', err);
      alert('Failed to delete document.');
    }
  };

  const handleSearch = async e => {
    e.preventDefault();
    if (!activeDoc || !searchQuery.trim()) return;

    setIsSearching(true);
    setSearchError(null);
    try {
      const res = await ragService.searchInDocument(
        activeDoc.document_id,
        searchQuery.trim()
      );
      setSearchResults(res.data?.results || []);
    } catch (err) {
      console.error('Search in doc error:', err);
      setSearchError(
        err.response?.data?.msg ||
          err.message ||
          'Semantic search encountered an error.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleAsk = async e => {
    e.preventDefault();
    if ((!activeDoc && !askAllDocs) || !askQuery.trim()) return;

    setIsAsking(true);
    setAskError(null);
    try {
      const res = askAllDocs
        ? await ragService.queryAllDocuments(askQuery.trim())
        : await ragService.queryDocument(activeDoc.document_id, askQuery.trim());
      setAskResponse(res.data);
    } catch (err) {
      console.error('AI ask error:', err);
      setAskError(
        err.response?.data?.msg ||
          err.message ||
          'Could not get an answer from the document.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className={styles.rag}>
      {/* Knowledge Base Hero Card */}
      <section className={styles.rag__hero}>
        <p className={styles.rag__eyebrow}>KNOWLEDGE BASE</p>
        <h1 className={styles.rag__title}>Private PDF library</h1>
        <p className={styles.rag__subtitle}>
          Upload study or reference PDFs to your own workspace. Each file is
          indexed for semantic search and optional AI answers that cite passages
          from that document only. File size limits apply on the server; other
          users never see your uploads.
        </p>
      </section>

      <div className={styles.rag__columns}>
        {/* Left Library Column */}
        <div className={styles.rag__left}>
          <div className={styles.rag__libraryCard}>
            <h2 className={styles.rag__libraryTitle}>Library</h2>
            <p className={styles.rag__librarySubtitle}>
              Add PDFs here. Processing runs once per upload.
            </p>

            {/* Upload Box */}
            <div className={styles.rag__uploadBox}>
              <p className={styles.rag__uploadNote}>
                Accepted format: PDF. Maximum file size is enforced by the server.
              </p>

              <input
                ref={fileInputRef}
                type='file'
                accept='.pdf,application/pdf'
                style={{ display: 'none' }}
                onChange={handleFileSelect}
              />

              <div className={styles.rag__uploadBtnRow}>
                <button
                  type='button'
                  className={styles.rag__chooseBtn}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileText size={14} />
                  <span>Choose file</span>
                </button>

                <button
                  type='button'
                  className={styles.rag__uploadSubmitBtn}
                  onClick={handleUploadSubmit}
                  disabled={!selectedFile || isUploading}
                >
                  {isUploading ? (
                    <Loader2
                      size={14}
                      style={{ animation: 'spin 1s linear infinite' }}
                    />
                  ) : (
                    <Upload size={14} />
                  )}
                  <span>{isUploading ? 'Uploading…' : 'Upload'}</span>
                </button>
              </div>

              <span className={styles.rag__selectedFileName}>
                {selectedFile ? selectedFile.name : 'No file selected.'}
              </span>

              {uploadError && (
                <p
                  style={{
                    color: 'var(--error)',
                    fontSize: '0.7rem',
                    marginTop: 4,
                  }}
                >
                  {uploadError}
                </p>
              )}
            </div>

            {/* Document List */}
            {isLoadingDocs ? (
              <div
                className={`${ui.pageStates__message} ${ui['pageStates__message--loading']}`}
                style={{ padding: 'var(--spacing-md)' }}
              >
                <Loader2
                  size={18}
                  style={{ animation: 'spin 1s linear infinite', marginBottom: 4 }}
                />
                <p style={{ fontSize: 'var(--text-xs)' }}>Loading library…</p>
              </div>
            ) : docsError ? (
              <div
                className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
                style={{ margin: 0, padding: 'var(--spacing-md)' }}
              >
                <p style={{ fontSize: 'var(--text-xs)' }}>{docsError}</p>
              </div>
            ) : documents.length === 0 ? (
              <p
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-tertiary)',
                  textAlign: 'center',
                  padding: 'var(--spacing-md)',
                }}
              >
                No documents uploaded yet.
              </p>
            ) : (
              <div className={styles.rag__docList}>
                {documents.map(doc => {
                  const isActive = activeDoc?.document_id === doc.document_id;
                  return (
                    <div
                      key={doc.document_id}
                      className={`${styles.rag__docItem} ${
                        isActive ? styles['rag__docItem--active'] : ''
                      }`}
                      onClick={() => setActiveDoc(doc)}
                      role='button'
                      tabIndex={0}
                    >
                      <div className={styles.rag__docInfo}>
                        <p className={styles.rag__docName} title={doc.title}>
                          {doc.title}
                        </p>
                        <span
                          className={`${styles.rag__statusBadge} ${
                            styles[`rag__statusBadge--${doc.status}`]
                          }`}
                        >
                          {doc.status}
                        </span>
                      </div>

                      <button
                        type='button'
                        className={styles.rag__deleteBtn}
                        onClick={e => handleDelete(doc.document_id, e)}
                        title='Delete document'
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Active Document Details & Reader */}
        <div className={styles.rag__right}>
          {!activeDoc ? (
            <div className={styles.rag__emptyStateCard}>
              Choose a document from the library to open the reader, run semantic
              search over its text, and ask questions with AI-assisted answers
              grounded in that file.
            </div>
          ) : activeDoc.status === 'processing' ? (
            <div className={styles.rag__emptyStateCard}>
              <Loader2
                size={24}
                style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }}
              />
              <p style={{ fontWeight: 600 }}>Processing document…</p>
              <p style={{ fontSize: 'var(--text-xs)', marginTop: 4 }}>
                Parsing text chunks and creating vector embeddings. Please wait.
              </p>
            </div>
          ) : (
            <>
              {/* Reader Preview */}
              <section className={styles.rag__activeCard}>
                <div className={styles.rag__activeHeader}>
                  <div>
                    <h3 className={styles.rag__sectionTitle}>Reader</h3>
                    <p className={styles.rag__sectionDesc}>
                      Inline preview of the selected PDF.
                    </p>
                  </div>
                </div>

                {isLoadingPdf ? (
                  <div
                    style={{
                      height: 300,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#f8fafc',
                    }}
                  >
                    <Loader2
                      size={24}
                      style={{ animation: 'spin 1s linear infinite' }}
                    />
                  </div>
                ) : pdfBlobUrl ? (
                  <iframe
                    title='PDF Reader'
                    src={pdfBlobUrl}
                    className={styles.rag__pdfViewer}
                  />
                ) : (
                  <div
                    style={{
                      padding: 'var(--spacing-xl)',
                      textAlign: 'center',
                      color: 'var(--text-tertiary)',
                    }}
                  >
                    PDF preview unavailable.
                  </div>
                )}
              </section>

              {/* Semantic Search */}
              <section className={styles.rag__activeCard}>
                <h3 className={styles.rag__sectionTitle}>Semantic search</h3>
                <p className={styles.rag__sectionDesc}>
                  Finds passages by meaning (embeddings), not only exact keywords.
                </p>

                <form onSubmit={handleSearch} className={styles.rag__inputRow}>
                  <label
                    htmlFor='rag-search-input'
                    style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}
                  >
                    Search query
                  </label>
                  <div className={styles.rag__searchBar}>
                    <input
                      id='rag-search-input'
                      type='text'
                      className={styles.rag__textInput}
                      placeholder='Describe the topic or phrase you are looking for'
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                    />
                    <button
                      type='submit'
                      className={styles.rag__actionBtn}
                      disabled={isSearching || !searchQuery.trim()}
                    >
                      {isSearching ? (
                        <Loader2
                          size={14}
                          style={{ animation: 'spin 1s linear infinite' }}
                        />
                      ) : (
                        <Search size={14} />
                      )}
                      <span>Search</span>
                    </button>
                  </div>
                </form>

                {searchError && (
                  <div
                    className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
                    style={{ margin: 0, padding: '0.75rem 1rem' }}
                  >
                    <p>{searchError}</p>
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className={styles.rag__searchResults}>
                    {searchResults.map((hit, idx) => (
                      <div key={idx} className={styles.rag__searchHit}>
                        <div className={styles.rag__hitMeta}>
                          <span className={styles.rag__hitScore}>
                            {(hit.score * 100).toFixed(1)}% match (score:{' '}
                            {hit.score})
                          </span>
                          <span>Chunk #{hit.chunkIndex}</span>
                        </div>
                        <p className={styles.rag__hitExcerpt}>{hit.excerpt}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Ask with AI */}
              <section className={styles.rag__activeCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h3 className={styles.rag__sectionTitle} style={{ margin: 0 }}>Ask with AI</h3>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', color: '#475569' }}>
                    <input
                      type='checkbox'
                      checked={askAllDocs}
                      onChange={e => setAskAllDocs(e.target.checked)}
                    />
                    <span>Search across all my PDFs ({documents.filter(d => d.status === 'ready').length})</span>
                  </label>
                </div>
                <p className={styles.rag__sectionDesc}>
                  {askAllDocs
                    ? 'Synthesizes grounded answers across all your processed PDFs with document-attributed citations.'
                    : 'Answers use only retrieved excerpts from this PDF, with citations where possible. When the document includes code, the reply may show it in formatted blocks you can copy.'}
                </p>

                <form onSubmit={handleAsk} className={styles.rag__inputRow}>
                  <label
                    htmlFor='rag-ask-input'
                    style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}
                  >
                    Question
                  </label>
                  <textarea
                    id='rag-ask-input'
                    className={styles.rag__textarea}
                    placeholder='What does this PDF recommend for route persistence?'
                    value={askQuery}
                    onChange={e => setAskQuery(e.target.value)}
                  />

                  <button
                    type='submit'
                    className={styles.rag__actionBtn}
                    style={{ width: 'fit-content' }}
                    disabled={isAsking || !askQuery.trim()}
                  >
                    {isAsking ? (
                      <Loader2
                        size={14}
                        style={{ animation: 'spin 1s linear infinite' }}
                      />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>Ask</span>
                  </button>
                </form>

                {askError && (
                  <div
                    className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`}
                    style={{ margin: 0, padding: '0.75rem 1rem' }}
                  >
                    <AlertCircle size={16} style={{ marginBottom: 4 }} />
                    <p>{askError}</p>
                  </div>
                )}

                {askResponse && (
                  <div className={styles.rag__answerBox}>
                    <RagAnswerBody>{askResponse.answer}</RagAnswerBody>

                    {askResponse.citations?.length > 0 && (
                      <div className={styles.rag__citationsRow}>
                        <span>Sources cited:</span>
                        {askResponse.citations.map((c, i) => (
                          <span key={i} className={styles.rag__citationPill}>
                            [{c.ref}] {c.documentTitle ? `${c.documentTitle} · ` : ''}Chunk #{c.chunkIndex}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
