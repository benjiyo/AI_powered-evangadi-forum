import fs from 'fs';
import path from 'path';

// Minimal valid PDF binary
const createSimplePdf = (filePath) => {
  const content = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
5 0 obj << /Length 120 >> stream
BT
/F1 12 Tf
72 712 Td
(React Router and State Persistence Guide: In modern single page applications, URL state and localStorage should be synchronized.) Tj
ET
endstream
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000224 00000 n 
0000000305 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
475
%%EOF`;
  fs.writeFileSync(filePath, content, 'utf8');
};

const pdfPath = path.resolve('./sample_guide.pdf');
createSimplePdf(pdfPath);

const BASE = 'http://localhost:3777';

async function runTests() {
  console.log('--- STARTING E2E API INTEGRATION TESTS ---');

  // 1. Health
  const healthRes = await fetch(`${BASE}/health`);
  const health = await healthRes.json();
  console.log('1. GET /health:', health.status === 'ok' ? 'PASS' : 'FAIL');

  // 2. Register Abebe
  const user1Email = `abebe_${Date.now()}@test.com`;
  const reg1Res = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Abebe',
      lastName: 'Kebede',
      email: user1Email,
      password: 'password123',
    }),
  });
  const reg1Data = await reg1Res.json();
  console.log('2. POST /api/auth/register (User 1):', reg1Res.status === 201 ? 'PASS' : 'FAIL', reg1Data.message);

  // 3. Login Abebe
  const login1Res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: user1Email,
      password: 'password123',
    }),
  });
  const login1Data = await login1Res.json();
  const token1 = login1Data.token;
  console.log('3. POST /api/auth/login (User 1):', Boolean(token1) ? 'PASS' : 'FAIL');

  // 4. Register & Login User 2 (Chala)
  const user2Email = `chala_${Date.now()}@test.com`;
  const reg2Res = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Chala',
      lastName: 'Tesfaye',
      email: user2Email,
      password: 'password123',
    }),
  });
  const login2Res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: user2Email,
      password: 'password123',
    }),
  });
  const login2Data = await login2Res.json();
  const token2 = login2Data.token;
  console.log('4. Register & Login User 2:', Boolean(token2) ? 'PASS' : 'FAIL');

  // 5. Create Question 1 (by Abebe)
  const q1Res = await fetch(`${BASE}/api/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`,
    },
    body: JSON.stringify({
      title: 'React Router: useParams() returns undefined after hard refresh on dynamic route',
      content: 'I have a route configured with /question/:questionHash and when I reload the page, useParams returns undefined.',
    }),
  });
  const q1Data = await q1Res.json();
  const q1 = q1Data.data;
  console.log('5. POST /api/questions (Create Q1):', q1Res.status === 201 && q1.questionHash ? 'PASS' : 'FAIL', q1.questionHash);

  // 6. Create Question 2 (by Abebe)
  const q2Res = await fetch(`${BASE}/api/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`,
    },
    body: JSON.stringify({
      title: 'How to design a scalable Role-Based Access Control (RBAC) system in Node.js?',
      content: 'I need to implement permissions and role hierarchy for admin and standard users with JWT.',
    }),
  });
  const q2Data = await q2Res.json();
  console.log('6. POST /api/questions (Create Q2):', q2Res.status === 201 ? 'PASS' : 'FAIL');

  // 7. List Questions
  const listRes = await fetch(`${BASE}/api/questions`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const listData = await listRes.json();
  console.log('7. GET /api/questions (Total):', listData.data?.length >= 2 ? 'PASS' : 'FAIL', `(${listData.data?.length} questions)`);

  // 8. List My Questions (mine=true)
  const mineRes = await fetch(`${BASE}/api/questions?mine=true`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const mineData = await mineRes.json();
  console.log('8. GET /api/questions?mine=true:', mineData.data?.length >= 2 ? 'PASS' : 'FAIL');

  // 9. Search Questions (Keyword)
  const kwRes = await fetch(`${BASE}/api/questions?search=useParams`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const kwData = await kwRes.json();
  console.log('9. GET /api/questions?search=useParams:', kwData.data?.length >= 1 ? 'PASS' : 'FAIL');

  // 10. Semantic Search Questions
  const semRes = await fetch(`${BASE}/api/questions/search?query=react+route+parameters+refresh`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const semData = await semRes.json();
  console.log('10. GET /api/questions/search (Semantic):', Array.isArray(semData.data) ? 'PASS' : 'FAIL', `matches: ${semData.data?.length}`);

  // 11. Single Question Details
  const singleRes = await fetch(`${BASE}/api/questions/${q1.questionHash}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const singleData = await singleRes.json();
  console.log('11. GET /api/questions/:hash:', singleRes.status === 200 && singleData.question?.title === q1.title ? 'PASS' : 'FAIL');

  // 12. Similar Questions
  const simRes = await fetch(`${BASE}/api/questions/${q1.questionHash}/similar`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const simData = await simRes.json();
  console.log('12. GET /api/questions/:hash/similar:', Array.isArray(simData.data) ? 'PASS' : 'FAIL');

  // 13. Draft Coach
  const coachRes = await fetch(`${BASE}/api/questions/draft-coach`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`,
    },
    body: JSON.stringify({
      title: 'Need help with DB',
      content: 'My query is failing and returning empty results when called.',
    }),
  });
  const coachData = await coachRes.json();
  console.log('13. POST /api/questions/draft-coach:', coachRes.status === 200 && Array.isArray(coachData.data?.tips) ? 'PASS' : 'FAIL', coachData.data?.tips?.length, 'tips');

  // 14. Answer Fit
  const fitRes = await fetch(`${BASE}/api/questions/${q1.questionHash}/answer-fit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`,
    },
    body: JSON.stringify({
      answerText: 'Make sure your route in App.jsx matches the exact param name :questionHash and Vite fallback is configured.',
    }),
  });
  const fitData = await fitRes.json();
  console.log('14. POST /api/questions/:hash/answer-fit:', fitRes.status === 200 && fitData.data?.level ? 'PASS' : 'FAIL', `level: ${fitData.data?.level}`);

  // 15. Prevent answering own question
  const ownAnswerRes = await fetch(`${BASE}/api/answers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`, // Abebe answering own question
    },
    body: JSON.stringify({
      questionId: q1.id,
      content: 'Here is my own answer to my question which should be rejected by server.',
    }),
  });
  console.log('15. POST /api/answers (Own question reject):', ownAnswerRes.status === 400 ? 'PASS' : 'FAIL');

  // 16. User 2 answers Abebe's question
  const answerRes = await fetch(`${BASE}/api/answers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token2}`, // Chala answering
    },
    body: JSON.stringify({
      questionId: q1.id,
      content: 'You should configure your client router and verify that index.html is served for all dynamic path fallbacks.',
    }),
  });
  const answerData = await answerRes.json();
  console.log('16. POST /api/answers (User 2 answering):', answerRes.status === 201 && answerData.data?.author?.firstName === 'Chala' ? 'PASS' : 'FAIL');

  // 17. Upload RAG PDF document
  const fileBytes = fs.readFileSync(pdfPath);
  const formData = new FormData();
  formData.append('file', new Blob([fileBytes], { type: 'application/pdf' }), 'sample_guide.pdf');

  const uploadRes = await fetch(`${BASE}/api/rag/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: formData,
  });
  const uploadData = await uploadRes.json();
  const doc = uploadData.data;
  console.log('17. POST /api/rag/documents (Upload PDF):', uploadRes.status === 201 && doc?.document_id ? 'PASS' : 'FAIL', `docId: ${doc?.document_id}`);

  // 18. List RAG Documents
  const listDocsRes = await fetch(`${BASE}/api/rag/documents`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const listDocsData = await listDocsRes.json();
  console.log('18. GET /api/rag/documents:', listDocsData.data?.length >= 1 ? 'PASS' : 'FAIL');

  // 19. Get RAG Document Metadata
  const docMetaRes = await fetch(`${BASE}/api/rag/documents/${doc.document_id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const docMetaData = await docMetaRes.json();
  console.log('19. GET /api/rag/documents/:id:', docMetaRes.status === 200 && docMetaData.data?.title === 'sample_guide.pdf' ? 'PASS' : 'FAIL');

  // 20. Stream RAG Document PDF
  const fileStreamRes = await fetch(`${BASE}/api/rag/documents/${doc.document_id}/file`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  console.log('20. GET /api/rag/documents/:id/file:', fileStreamRes.status === 200 && fileStreamRes.headers.get('content-type')?.includes('application/pdf') ? 'PASS' : 'FAIL');

  // 21. Semantic Search in PDF
  const ragSearchRes = await fetch(`${BASE}/api/rag/documents/${doc.document_id}/search?query=state+persistence`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const ragSearchData = await ragSearchRes.json();
  console.log('21. GET /api/rag/documents/:id/search:', ragSearchRes.status === 200 && Array.isArray(ragSearchData.data?.results) ? 'PASS' : 'FAIL');

  // 22. AI Query Grounded in PDF
  const ragQueryRes = await fetch(`${BASE}/api/rag/documents/${doc.document_id}/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token1}`,
    },
    body: JSON.stringify({ query: 'What does this document say about state persistence?' }),
  });
  const ragQueryData = await ragQueryRes.json();
  console.log('22. POST /api/rag/documents/:id/query:', ragQueryRes.status === 200 && ragQueryData.data?.answer ? 'PASS' : 'FAIL');

  // 23. Delete Document
  const delDocRes = await fetch(`${BASE}/api/rag/documents/${doc.document_id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token1}` },
  });
  console.log('23. DELETE /api/rag/documents/:id:', delDocRes.status === 200 ? 'PASS' : 'FAIL');

  console.log('--- ALL 23 INTEGRATION TESTS FINISHED ---');
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
