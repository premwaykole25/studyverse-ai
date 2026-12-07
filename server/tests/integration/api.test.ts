import JSZip from 'jszip';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

const { default: app } = await import('../../src/index.js');

describe('StudyVerse API integration', () => {
  beforeEach(() => {
    generateContentMock.mockReset();
    process.env.GEMINI_API_KEY = 'AQ.TestMockGeminiKey1234567890abcdef';
  });

  it('GET /api/health returns service status and AI flag', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.aiConfigured).toBe(true);
    expect(typeof res.body.model).toBe('string');
  });

  it('returns structured JSON 404 for unknown /api/* routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('POST /api/materials/text validates minimum length and parses valid study text', async () => {
    const invalid = await request(app)
      .post('/api/materials/text')
      .send({ title: 'Bio', text: 'Too short' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const valid = await request(app)
      .post('/api/materials/text')
      .send({
        title: 'Cell Biology',
        text: 'Mitochondria generate most of the chemical energy needed to power biochemical reactions in eukaryotic cells.',
      });
    expect(valid.status).toBe(200);
    expect(valid.body.success).toBe(true);
    expect(valid.body.material.wordCount).toBe(15);
  });

  it('POST /api/materials/upload handles missing, valid DOCX, and spoofed PDF files', async () => {
    const noFile = await request(app).post('/api/materials/upload');
    expect(noFile.status).toBe(400);
    expect(noFile.body.error.code).toBe('NO_FILE');

    const spoofedPdf = await request(app)
      .post('/api/materials/upload')
      .attach('file', Buffer.from('NOT A REAL PDF'), 'spoofed.pdf');
    expect(spoofedPdf.status).toBe(400);
    expect(spoofedPdf.body.error.code).toBe('INVALID_FILE_SIGNATURE');

    const zip = new JSZip();
    zip.file(
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
    );
    zip.file(
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    );
    zip.file(
      'word/document.xml',
      '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Photosynthesis transforms light energy into glucose.</w:t></a:r></w:p></w:body></w:document>'.replace(
        '</a:r>',
        '</w:r>'
      )
    );
    const docxBuf = await zip.generateAsync({ type: 'nodebuffer' });

    const okDocx = await request(app)
      .post('/api/materials/upload')
      .attach('file', docxBuf, 'biology_ch1.docx');
    expect(okDocx.status).toBe(200);
    expect(okDocx.body.material.sourceType).toBe('docx');
    expect(okDocx.body.material.extractedText).toContain('Photosynthesis transforms light energy');
  });

  it('POST /api/materials/ocr-image blocks missing, unsupported, and spoofed image payloads', async () => {
    const missing = await request(app).post('/api/materials/ocr-image');
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('NO_IMAGE');

    const unsupported = await request(app)
      .post('/api/materials/ocr-image')
      .attach('image', Buffer.from('<svg></svg>'), { filename: 'note.svg', contentType: 'image/svg+xml' });
    expect(unsupported.status).toBe(400);
    expect(unsupported.body.error.code).toBe('UNSUPPORTED_IMAGE');

    const spoofedPng = await request(app)
      .post('/api/materials/ocr-image')
      .attach('image', Buffer.from('not really png bytes at all'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body.error.code).toBe('INVALID_FILE_SIGNATURE');
  });

  it('POST /api/ai/buddy & /api/ai/notes validate payloads, call Gemini, and guard missing API key', async () => {
    const badNotes = await request(app)
      .post('/api/ai/notes')
      .send({ title: 'Short', content: 'Too short', mode: 'quick' });
    expect(badNotes.status).toBe(400);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        reply: 'Focus on how ATP powers cellular work!',
        mood: 'happy',
        tip: 'Draw the diagram once from memory.',
      }),
    });

    const okBuddy = await request(app)
      .post('/api/ai/buddy')
      .send({ message: 'How does ATP work?', materialTitle: 'Biology' });
    expect(okBuddy.status).toBe(200);
    expect(okBuddy.body.data.mood).toBe('happy');
    expect(okBuddy.body.data.reply).toContain('ATP');

    // Missing API key returns 503 MISSING_API_KEY
    delete process.env.GEMINI_API_KEY;
    const missingKeyRes = await request(app)
      .post('/api/ai/buddy')
      .send({ message: 'Help me study' });
    expect(missingKeyRes.status).toBe(503);
    expect(missingKeyRes.body.error.code).toBe('MISSING_API_KEY');
  });

  it('supports full Collaborative Study Rooms lifecycle and 404 edge cases', async () => {
    const createRes = await request(app).post('/api/rooms').send({
      name: 'Physics Sprint',
      subject: 'Mechanics',
      hostName: 'Alex',
      hostInitials: 'AX',
    });
    expect(createRes.status).toBe(201);
    const code = createRes.body.room.code;
    expect(code).toMatch(/^SV-[A-Z0-9]{4}$/);

    const listRes = await request(app).get('/api/rooms');
    expect(listRes.status).toBe(200);
    expect(listRes.body.rooms.some((r: { code: string }) => r.code === code)).toBe(true);

    const joinRes = await request(app).post('/api/rooms/join').send({
      code,
      memberName: 'Sam',
      memberInitials: 'SM',
    });
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.room.members).toHaveLength(2);

    const shareRes = await request(app).post(`/api/rooms/${code}/share-material`).send({
      id: 'mat-test-1',
      title: 'Kinematics Notes',
      sourceType: 'txt',
      wordCount: 20,
      extractedText: 'Velocity is displacement per unit time and acceleration is rate of change of velocity.',
      sharedBy: 'Alex',
    });
    expect(shareRes.status).toBe(200);
    expect(shareRes.body.room.sharedMaterials).toHaveLength(1);

    const quizRes = await request(app).post(`/api/rooms/${code}/quiz`).send({
      title: 'Kinematics Quick Check',
      createdBy: 'Alex',
      questions: [
        {
          id: 'q1',
          question: 'Unit of acceleration?',
          options: ['m/s', 'm/s^2', 'N', 'J'],
          correctIndex: 1,
          explanation: 'Acceleration is change in velocity per second.',
          topic: 'Kinematics',
        },
      ],
    });
    expect(quizRes.status).toBe(200);

    const submitRes = await request(app).post(`/api/rooms/${code}/submit-quiz`).send({
      memberName: 'Sam',
      scorePercent: 100,
    });
    expect(submitRes.status).toBe(200);
    const sam = submitRes.body.room.members.find((m: { name: string }) => m.name === 'Sam');
    expect(sam.bestScorePercent).toBe(100);
    expect(sam.quizzesCompleted).toBe(1);

    const msgRes = await request(app).post(`/api/rooms/${code}/messages`).send({
      author: 'Sam',
      initials: 'SM',
      text: 'Great quiz!',
    });
    expect(msgRes.status).toBe(200);

    const notFoundRes = await request(app).get('/api/rooms/SV-0000');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe('ROOM_NOT_FOUND');
  });

  it('covers AI notes, flashcards, quiz, tutor, mindmap, revision, paper analyzer, evaluator, and OCR routes', async () => {
    const sampleContent =
      'Photosynthesis occurs in chloroplasts using chlorophyll to convert sunlight, carbon dioxide, and water into glucose and oxygen. Light-dependent reactions generate ATP and NADPH, while the Calvin cycle fixes carbon.';

    // 1. Notes: malformed response returns 502 INVALID_AI_RESPONSE, then fenced JSON succeeds
    generateContentMock.mockResolvedValueOnce({ text: 'not valid json' });
    const badJsonNotes = await request(app).post('/api/ai/notes').send({
      title: 'Photosynthesis',
      content: sampleContent,
      mode: 'quick',
    });
    expect(badJsonNotes.status).toBe(502);
    expect(badJsonNotes.body.error.code).toBe('INVALID_AI_RESPONSE');

    generateContentMock.mockResolvedValueOnce({
      text:
        '```json\n' +
        JSON.stringify({
          chapterTitle: 'Photosynthesis',
          introduction: 'Plants convert solar energy into glucose.',
          topics: [{ title: 'Light Reactions', explanation: 'Occur in thylakoids.', keyTakeaway: 'Produce ATP/NADPH' }],
          definitions: [{ term: 'Chlorophyll', definition: 'Green pigment absorbing light.' }],
          keyPoints: ['Calvin cycle occurs in stroma.'],
          summary: 'Light energy drives carbohydrate synthesis.',
        }) +
        '\n```',
    });
    const notesRes = await request(app).post('/api/ai/notes').send({
      title: 'Photosynthesis',
      content: sampleContent,
      mode: 'quick',
    });
    expect(notesRes.status).toBe(200);
    expect(notesRes.body.data.chapterTitle).toBe('Photosynthesis');

    // 2. Flashcards
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        cards: [{ front: 'Where does the Calvin cycle occur?', back: 'Stroma', topic: 'Biology', difficulty: 'easy' }],
      }),
    });
    const fcRes = await request(app).post('/api/ai/flashcards').send({
      title: 'Photosynthesis',
      content: sampleContent,
      count: 4,
    });
    expect(fcRes.status).toBe(200);
    expect(fcRes.body.data.cards).toHaveLength(1);

    // 3. Quiz
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        title: 'Bio Quiz',
        questions: [
          {
            question: 'Which pigment absorbs light?',
            options: ['Hemoglobin', 'Chlorophyll', 'Keratin', 'Melanin'],
            correctIndex: 1,
            explanation: 'Chlorophyll captures light photons.',
          },
        ],
      }),
    });
    const quizRes = await request(app).post('/api/ai/quiz').send({
      title: 'Photosynthesis',
      content: sampleContent,
      count: 4,
    });
    expect(quizRes.status).toBe(200);
    expect(quizRes.body.data.questions[0].correctIndex).toBe(1);

    // 4. Tutor
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        answer: 'Chlorophyll absorbs red and blue wavelengths.',
        foundInMaterial: true,
        citations: ['Photosynthesis section 1'],
        followUpSuggestions: ['Explain ATP synthase'],
      }),
    });
    const tutorRes = await request(app).post('/api/ai/tutor').send({
      title: 'Photosynthesis',
      content: sampleContent,
      message: 'What does chlorophyll do?',
      language: 'en',
    });
    expect(tutorRes.status).toBe(200);
    expect(tutorRes.body.data.foundInMaterial).toBe(true);

    // 5. MindMap
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        centralTopic: 'Photosynthesis',
        summary: 'Solar energy conversion',
        branches: [
          { id: 'b1', label: 'Light Reactions', children: [] },
          { id: 'b2', label: 'Calvin Cycle', children: [] },
        ],
      }),
    });
    const mmRes = await request(app).post('/api/ai/mindmap').send({
      title: 'Photosynthesis',
      content: sampleContent,
    });
    expect(mmRes.status).toBe(200);
    expect(mmRes.body.data.branches).toHaveLength(2);

    // 6. Revision Sheet
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        title: 'Photosynthesis Cheat Sheet',
        keyFacts: ['6CO2 + 6H2O -> C6H12O6 + 6O2'],
      }),
    });
    const revRes = await request(app).post('/api/ai/revision').send({
      title: 'Photosynthesis',
      content: sampleContent,
    });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.title).toBe('Photosynthesis Cheat Sheet');

    // 7. Answer Evaluator
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        marksAwarded: 8,
        maxMarks: 10,
        percentage: 80,
        gradeBand: 'Strong',
        overallFeedback: 'Accurate core explanation.',
        rubric: [
          { criterion: 'Accuracy', score: 3, maxScore: 4, feedback: 'Clear.' },
          { criterion: 'Completeness', score: 3, maxScore: 3, feedback: 'Covers light & dark reactions.' },
          { criterion: 'Structure', score: 2, maxScore: 3, feedback: 'Well organized.' },
        ],
        strengths: ['Correct organelle'],
        missingPoints: ['Mention NADP+'],
        structuralImprovements: ['Include balanced chemical equation'],
        modelAnswer: 'Photosynthesis uses chlorophyll in chloroplasts to convert light energy into chemical glucose.',
        citations: ['Photosynthesis section 1'],
      }),
    });
    const evalRes = await request(app).post('/api/ai/evaluate-answer').send({
      materialTitle: 'Biology',
      materialContent: sampleContent,
      question: 'Explain photosynthesis briefly.',
      studentAnswer: 'Photosynthesis uses sunlight and chlorophyll in plants to make glucose.',
      maxMarks: 10,
    });
    expect(evalRes.status).toBe(200);
    expect(evalRes.body.data.percentage).toBe(80);

    // 8. Valid PNG OCR Upload
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        suggestedTitle: 'Board Notes',
        extractedText: 'Calvin cycle fixes CO2 into G3P using ATP and NADPH.',
        confidence: 'high',
        structureSummary: 'Short equation note',
        illegibleParts: [],
      }),
    });
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2]);
    const ocrRes = await request(app)
      .post('/api/materials/ocr-image')
      .field('titleHint', 'Calvin Cycle')
      .attach('image', validPng, { filename: 'notes.png', contentType: 'image/png' });
    expect(ocrRes.status).toBe(200);
    expect(ocrRes.body.ocr.title).toBe('Calvin Cycle');
    expect(ocrRes.body.ocr.confidence).toBe('high');
  });

  it('maps Gemini quota (429), invalid key (403), and network errors safely', async () => {
    generateContentMock.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED quota exceeded'));
    const rateRes = await request(app).post('/api/ai/buddy').send({ message: 'Hi' });
    expect(rateRes.status).toBe(429);
    expect(rateRes.body.error.code).toBe('AI_RATE_LIMIT');

    generateContentMock.mockRejectedValueOnce(new Error('403 API_KEY_INVALID AIzaSyDummy1234567890123456'));
    const authRes = await request(app).post('/api/ai/buddy').send({ message: 'Hi' });
    expect(authRes.status).toBe(503);
    expect(authRes.body.error.code).toBe('INVALID_SERVER_API_KEY');
    expect(authRes.body.error.message).not.toContain('AIzaSyDummy');
  });

  it('fails over cleanly when primary Gemini model returns 503 UNAVAILABLE and hides raw JSON when all models are busy', async () => {
    const busyError = new Error(
      'got status: 503 . {"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
    );
    generateContentMock
      .mockRejectedValueOnce(busyError)
      .mockRejectedValueOnce(busyError)
      .mockResolvedValueOnce({
        text: JSON.stringify({
          cards: [{ front: 'What triggers fallback?', back: '503 high demand', topic: 'Reliability', difficulty: 'medium' }],
        }),
      });

    const recoveredRes = await request(app).post('/api/ai/flashcards').send({
      title: 'Resilience',
      content: 'Distributed systems switch to healthy backup models whenever primary inference endpoints return 503 high demand.',
      count: 4,
    });
    expect(recoveredRes.status).toBe(200);
    expect(recoveredRes.body.data.cards[0].back).toBe('503 high demand');
    expect(generateContentMock).toHaveBeenCalledTimes(3);
    expect(generateContentMock.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');
    expect(generateContentMock.mock.calls[2][0].model).not.toBe('gemini-3.5-flash-lite');

    generateContentMock.mockReset();
    generateContentMock.mockRejectedValue(busyError);
    const allBusyRes = await request(app).post('/api/ai/buddy').send({ message: 'Still busy?' });
    expect(allBusyRes.status).toBe(503);
    expect(allBusyRes.body.error.code).toBe('AI_SERVICE_BUSY');
    expect(allBusyRes.body.error.retryable).toBe(true);
    expect(allBusyRes.body.error.message).not.toContain('{"error"');
  });

  it('covers note section regeneration, mock exam, planner, analytics, paper analyzer, YouTube validation, and room listing', async () => {
    const sampleContent =
      'Thermodynamics studies heat, work, and entropy. The first law states energy is conserved across closed thermodynamic processes.';

    // YouTube URL validation on /api/materials/youtube
    const badYt = await request(app).post('/api/materials/youtube').send({ url: 'https://evil.example/watch?v=1234567' });
    expect(badYt.status).toBe(400);
    expect(badYt.body.error.code).toBe('INVALID_YOUTUBE_URL');

    // Regenerate note section
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({ updatedSection: 'Updated concise thermodynamic summary.' }),
    });
    const regenRes = await request(app).post('/api/ai/notes/regenerate-section').send({
      title: 'Thermodynamics',
      content: sampleContent,
      sectionKey: 'summary',
      currentValue: 'Old summary',
    });
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.updatedSection).toBe('Updated concise thermodynamic summary.');

    // Mock exam
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        title: 'Thermodynamics Exam',
        questions: [
          {
            question: 'What does the first law conserve?',
            options: ['Entropy', 'Energy', 'Pressure', 'Volume'],
            correctIndex: 1,
            explanation: 'First law states energy is conserved.',
          },
        ],
      }),
    });
    const examRes = await request(app).post('/api/ai/exam').send({
      title: 'Thermodynamics',
      content: sampleContent,
      questionCount: 5,
      difficulty: 'medium',
    });
    expect(examRes.status).toBe(200);
    expect(examRes.body.data.questions).toHaveLength(1);

    // Study planner
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        planTitle: 'Finals Sprint',
        strategySummary: 'Focus on laws and problem sets.',
        dailySchedule: [
          {
            dayNumber: 1,
            dateLabel: 'Day 1',
            focusTheme: 'First Law',
            tasks: [
              {
                id: 't1',
                subject: 'Physics',
                chapter: 'Thermodynamics',
                taskType: 'study',
                durationMinutes: 45,
                priority: 'high',
                description: 'Review energy balance derivations.',
              },
            ],
          },
        ],
      }),
    });
    const planRes = await request(app).post('/api/ai/planner').send({
      subjects: [{ name: 'Physics', chapters: ['Thermodynamics'], difficulty: 'medium' }],
      examDate: '2026-12-20',
      dailyHours: 3,
    });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.dailySchedule).toHaveLength(1);

    // Analytics insights
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        overallAssessment: 'Strong fundamentals with minor formula slips.',
        strongTopics: ['Energy Conservation'],
        weakTopics: ['Entropy Calculations'],
        repeatedMistakes: ['Sign convention on work'],
        recommendations: [
          { title: 'Review Entropy Formulas', actionType: 'flashcards', reason: 'Reinforce ΔS equations.' },
        ],
      }),
    });
    const analyticsRes = await request(app).post('/api/ai/analytics').send({
      attempts: [
        {
          title: 'Midterm Quiz',
          scorePercent: 75,
          topicBreakdown: [{ topic: 'Entropy', correct: 3, total: 4 }],
          missedQuestions: ['Calculate reversible entropy change'],
        },
      ],
    });
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.recommendations).toHaveLength(1);

    // Paper analyzer
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        examTitle: 'Physics Semester Paper',
        disclaimer: 'Derived strictly from uploaded paper text.',
        summary: 'High frequency of heat-engine questions.',
        recurringTopics: [
          { topic: 'Carnot Cycle', frequencyCount: 3, weightagePercent: 30 },
        ],
        practicePaper: [
          {
            number: 1,
            question: 'Derive Carnot efficiency.',
            marks: 8,
            topic: 'Carnot Cycle',
            difficulty: 'medium',
            markingHint: 'Include isothermal & adiabatic stages.',
          },
        ],
      }),
    });
    const paperRes = await request(app).post('/api/ai/paper-analyzer').send({
      examTitle: 'Physics Semester Paper',
      papersText: 'Q1 Derive Carnot engine efficiency between reservoirs T1 and T2. Q2 State second law of thermodynamics.',
      practiceCount: 4,
    });
    expect(paperRes.status).toBe(200);
    expect(paperRes.body.data.recurringTopics[0].topic).toBe('Carnot Cycle');

    // Room listing
    const listRes = await request(app).get('/api/rooms');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.rooms)).toBe(true);
  });
});
