import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import Course from '../models/Course.js';
import protect from '../middleware/authMiddleware.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({ storage });

// GET all courses
router.get('/courses', async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    return res.json(courses);
  } catch (error) {
    console.error('Get courses error:', error);
    return res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// POST course by instructor
router.post('/courses', protect, upload.array('files'), async (req, res) => {
  try {
    if (req.user.role !== 'instructor') {
      return res
        .status(403)
        .json({ error: 'Only instructors can upload courses.' });
    }

    const { title, description, price } = req.body;

    if (!title || !description) {
      return res
        .status(400)
        .json({ error: 'Title and description are required.' });
    }

    const filesData = (req.files || []).map((file) => ({
      name: file.filename,
      originalName: file.originalname,
      type: file.mimetype,
      url: `${req.protocol}://${req.get('host')}/uploads/${file.filename}`,
    }));

    let quiz = [];
    if (req.body.quiz) {
      try {
        const parsedQuiz = JSON.parse(req.body.quiz);
        quiz = Array.isArray(parsedQuiz) ? parsedQuiz : [];
      } catch {
        return res.status(400).json({ error: 'Invalid quiz payload.' });
      }
    }

    const normalizedPrice =
      price === undefined || price === null || price === ''
        ? 'Free'
        : price;

    const course = await Course.create({
      title: String(title).trim(),
      description: String(description).trim(),
      price: normalizedPrice,
      files: filesData,
      quiz,
      uploadedBy: req.user.email,
      instructorId: req.user._id,
      students: 0,
    });

    return res.status(201).json(course);
  } catch (error) {
    console.error('Create course error:', error);
    return res.status(500).json({ error: 'Failed to create course' });
  }
});

// DELETE course by ID
router.delete('/courses/:id', protect, async (req, res) => {
  try {
    if (req.user.role !== 'instructor') {
      return res
        .status(403)
        .json({ error: 'Only instructors can delete courses.' });
    }

    const existingCourse = await Course.findById(req.params.id);
    if (!existingCourse) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (
      existingCourse.uploadedBy &&
      existingCourse.uploadedBy !== req.user.email
    ) {
      return res
        .status(403)
        .json({ error: 'You can delete only your own courses.' });
    }

    await Course.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Delete course error:', error);
    return res.status(500).json({ error: 'Failed to delete course' });
  }
});

export default router;
