import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.VERCEL
  ? '/tmp/studyverse-data'
  : path.resolve(__dirname, '../../data');
const roomsFile = path.join(dataDir, 'rooms.json');

export interface RoomMember {
  name: string;
  initials: string;
  joinedAt: string;
  quizzesCompleted: number;
  bestScorePercent: number;
  lastScorePercent: number | null;
}

export interface RoomSharedMaterial {
  id: string;
  title: string;
  sourceType: string;
  wordCount: number;
  extractedText: string;
  sharedBy: string;
  sharedAt: string;
}

export interface RoomQuiz {
  id: string;
  title: string;
  questions: Array<{
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    topic: string;
  }>;
  createdBy: string;
  createdAt: string;
}

export interface RoomMessage {
  id: string;
  author: string;
  initials: string;
  text: string;
  createdAt: string;
}

export interface StudyRoom {
  id: string;
  code: string;
  name: string;
  subject: string;
  hostName: string;
  createdAt: string;
  members: RoomMember[];
  sharedMaterials: RoomSharedMaterial[];
  activeQuiz: RoomQuiz | null;
  messages: RoomMessage[];
}

function loadRooms(): StudyRoom[] {
  try {
    if (!fs.existsSync(roomsFile)) return [];
    const raw = fs.readFileSync(roomsFile, 'utf-8');
    return JSON.parse(raw) as StudyRoom[];
  } catch {
    return [];
  }
}

function saveRooms(rooms: StudyRoom[]): void {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(roomsFile, JSON.stringify(rooms, null, 2), 'utf-8');
  } catch {
    // Non-fatal persistence fallback
  }
}

let roomsCache: StudyRoom[] = loadRooms();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SV-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function findRoomByCode(code: string): StudyRoom {
  const normalized = code.trim().toUpperCase();
  const room = roomsCache.find((r) => r.code === normalized);
  if (!room) {
    throw new AppError(`Study room "${normalized}" was not found.`, {
      statusCode: 404,
      code: 'ROOM_NOT_FOUND',
    });
  }
  return room;
}

const router = Router();

router.get('/', (_req, res) => {
  const summaries = roomsCache.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    subject: r.subject,
    hostName: r.hostName,
    memberCount: r.members.length,
    materialCount: r.sharedMaterials.length,
    hasQuiz: Boolean(r.activeQuiz),
    createdAt: r.createdAt,
  }));
  res.json({ success: true, rooms: summaries });
});

router.post('/', (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        subject: z.string().trim().min(2).max(60),
        hostName: z.string().trim().min(1).max(60),
        hostInitials: z.string().trim().min(1).max(3).default('ST'),
      })
      .parse(req.body);

    let code = generateRoomCode();
    while (roomsCache.some((r) => r.code === code)) {
      code = generateRoomCode();
    }

    const room: StudyRoom = {
      id: `room-${Date.now()}`,
      code,
      name: body.name,
      subject: body.subject,
      hostName: body.hostName,
      createdAt: new Date().toISOString(),
      members: [
        {
          name: body.hostName,
          initials: body.hostInitials.toUpperCase(),
          joinedAt: new Date().toISOString(),
          quizzesCompleted: 0,
          bestScorePercent: 0,
          lastScorePercent: null,
        },
      ],
      sharedMaterials: [],
      activeQuiz: null,
      messages: [
        {
          id: `rmsg-${Date.now()}`,
          author: body.hostName,
          initials: body.hostInitials.toUpperCase(),
          text: `Created study room "${body.name}" (${code}). Share materials or start a group quiz!`,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    roomsCache = [room, ...roomsCache].slice(0, 60);
    saveRooms(roomsCache);
    res.status(201).json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.post('/join', (req, res, next) => {
  try {
    const body = z
      .object({
        code: z.string().trim().min(3).max(16),
        memberName: z.string().trim().min(1).max(60),
        memberInitials: z.string().trim().min(1).max(3).default('ST'),
      })
      .parse(req.body);

    const room = findRoomByCode(body.code);
    const exists = room.members.some(
      (m) => m.name.toLowerCase() === body.memberName.toLowerCase()
    );
    if (!exists) {
      room.members.push({
        name: body.memberName,
        initials: body.memberInitials.toUpperCase(),
        joinedAt: new Date().toISOString(),
        quizzesCompleted: 0,
        bestScorePercent: 0,
        lastScorePercent: null,
      });
      room.messages.push({
        id: `rmsg-${Date.now()}`,
        author: body.memberName,
        initials: body.memberInitials.toUpperCase(),
        text: `${body.memberName} joined the study room.`,
        createdAt: new Date().toISOString(),
      });
      saveRooms(roomsCache);
    }

    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.get('/:code', (req, res, next) => {
  try {
    const room = findRoomByCode(req.params.code);
    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/share-material', (req, res, next) => {
  try {
    const room = findRoomByCode(req.params.code);
    const body = z
      .object({
        id: z.string().min(1),
        title: z.string().min(1).max(160),
        sourceType: z.string().min(1).max(20),
        wordCount: z.number().int().min(0),
        extractedText: z.string().min(10).max(120000),
        sharedBy: z.string().min(1).max(60),
      })
      .parse(req.body);

    const already = room.sharedMaterials.some((m) => m.title === body.title);
    if (!already) {
      room.sharedMaterials.unshift({
        ...body,
        sharedAt: new Date().toISOString(),
      });
      room.messages.push({
        id: `rmsg-${Date.now()}`,
        author: body.sharedBy,
        initials: body.sharedBy.slice(0, 2).toUpperCase(),
        text: `Shared material: "${body.title}" (${body.wordCount} words)`,
        createdAt: new Date().toISOString(),
      });
      saveRooms(roomsCache);
    }

    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/quiz', (req, res, next) => {
  try {
    const room = findRoomByCode(req.params.code);
    const body = z
      .object({
        title: z.string().min(1),
        createdBy: z.string().min(1),
        questions: z
          .array(
            z.object({
              id: z.string().min(1),
              question: z.string().min(1),
              options: z.array(z.string()).length(4),
              correctIndex: z.number().int().min(0).max(3),
              explanation: z.string().min(1),
              topic: z.string().default('General'),
            })
          )
          .min(1),
      })
      .parse(req.body);

    room.activeQuiz = {
      id: `rq-${Date.now()}`,
      title: body.title,
      questions: body.questions,
      createdBy: body.createdBy,
      createdAt: new Date().toISOString(),
    };
    room.messages.push({
      id: `rmsg-${Date.now()}`,
      author: body.createdBy,
      initials: body.createdBy.slice(0, 2).toUpperCase(),
      text: `Launched group quiz: "${body.title}" (${body.questions.length} questions)`,
      createdAt: new Date().toISOString(),
    });
    saveRooms(roomsCache);

    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/submit-quiz', (req, res, next) => {
  try {
    const room = findRoomByCode(req.params.code);
    const body = z
      .object({
        memberName: z.string().min(1),
        memberInitials: z.string().min(1).max(3).default('ST'),
        scorePercent: z.number().min(0).max(100),
      })
      .parse(req.body);

    let member = room.members.find(
      (m) => m.name.toLowerCase() === body.memberName.toLowerCase()
    );
    if (!member) {
      member = {
        name: body.memberName,
        initials: body.memberInitials.toUpperCase(),
        joinedAt: new Date().toISOString(),
        quizzesCompleted: 0,
        bestScorePercent: 0,
        lastScorePercent: null,
      };
      room.members.push(member);
    }

    member.quizzesCompleted += 1;
    member.lastScorePercent = body.scorePercent;
    member.bestScorePercent = Math.max(member.bestScorePercent, body.scorePercent);

    room.messages.push({
      id: `rmsg-${Date.now()}`,
      author: body.memberName,
      initials: body.memberInitials.toUpperCase(),
      text: `Completed the room quiz with ${body.scorePercent}%!`,
      createdAt: new Date().toISOString(),
    });

    saveRooms(roomsCache);
    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/messages', (req, res, next) => {
  try {
    const room = findRoomByCode(req.params.code);
    const body = z
      .object({
        author: z.string().trim().min(1).max(60),
        initials: z.string().trim().min(1).max(3).default('ST'),
        text: z.string().trim().min(1).max(1000),
      })
      .parse(req.body);

    room.messages.push({
      id: `rmsg-${Date.now()}`,
      author: body.author,
      initials: body.initials.toUpperCase(),
      text: body.text,
      createdAt: new Date().toISOString(),
    });
    if (room.messages.length > 100) {
      room.messages = room.messages.slice(-100);
    }
    saveRooms(roomsCache);

    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
});

export default router;
