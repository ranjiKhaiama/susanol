import express from 'express';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import MyCourse from '../models/MyCourse.js';
import protect from '../middleware/authMiddleware.js';

const router = express.Router();

const normalizeFiles = (files = []) => {
  return (Array.isArray(files) ? files : []).map((file) => ({
    name: file?.name || '',
    originalName: file?.originalName || file?.name || '',
    type: file?.type || '',
    url: file?.url || file?.content || '',
  }));
};

const normalizeQuiz = (quiz = []) => {
  return (Array.isArray(quiz) ? quiz : []).map((item) => ({
    question: item?.question || '',
    options:
      Array.isArray(item?.options) && item.options.length > 0
        ? item.options.filter(Boolean)
        : [item?.a, item?.b].filter(Boolean),
    a: item?.a || item?.options?.[0] || '',
    b: item?.b || item?.options?.[1] || '',
    answer: item?.answer || '',
  }));
};

router.post('/myCourses', protect, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res
        .status(403)
        .json({ error: 'Only students can purchase courses.' });
    }

    const { courseId } = req.body;

    if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ error: 'A valid courseId is required.' });
    }

    const course = await Course.findById(courseId);

    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const existing = await MyCourse.findOne({
      courseId: course._id,
      studentId: req.user._id,
    });

    if (existing) {
      return res.status(200).json({
        message: 'Already enrolled',
        myCourse: existing,
      });
    }

    const myCourse = await MyCourse.create({
      courseId: course._id,
      courseTitle: course.title,
      courseDescription: course.description || '',
      files: normalizeFiles(course.files),
      quiz: normalizeQuiz(course.quiz),
      price: course.price,
      studentId: req.user._id,
      student: req.user.email,
      studentName: req.user.name,
      progress: 0,
      completed: false,
      certificate: false,
    });

    await Course.findByIdAndUpdate(course._id, {
      $inc: { students: 1 },
    });

    return res.status(201).json({
      message: 'Enrollment successful',
      myCourse,
    });
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await MyCourse.findOne({
        courseId: req.body.courseId,
        studentId: req.user._id,
      });

      return res.status(200).json({
        message: 'Already enrolled',
        myCourse: existing,
      });
    }

    console.error('Create myCourse error:', error);
    return res.status(500).json({ error: 'Enrollment failed.' });
  }
});

router.get('/myCourses', protect, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res
        .status(403)
        .json({ error: 'Only students can view purchased courses.' });
    }

    const myCourses = await MyCourse.find({ studentId: req.user._id }).sort({
      createdAt: -1,
    });

    return res.json(myCourses);
  } catch (error) {
    console.error('Get myCourses error:', error);
    return res.status(500).json({ error: 'Failed to fetch purchased courses.' });
  }
});

router.put('/myCourses/:id', protect, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res
        .status(403)
        .json({ error: 'Only students can update course progress.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid myCourse ID.' });
    }

    const myCourse = await MyCourse.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!myCourse) {
      return res.status(404).json({ error: 'Purchased course not found.' });
    }

    const nextProgress = Number(req.body.progress);
    const progress = Number.isFinite(nextProgress)
      ? Math.min(100, Math.max(0, nextProgress))
      : myCourse.progress;

    const completed =
      typeof req.body.completed === 'boolean'
        ? req.body.completed
        : myCourse.completed;

    const certificate =
      typeof req.body.certificate === 'boolean'
        ? req.body.certificate
        : completed
          ? true
          : myCourse.certificate;

    myCourse.progress = progress;
    myCourse.completed = completed;
    myCourse.certificate = certificate;
    myCourse.completedAt = completed ? new Date() : myCourse.completedAt;
    myCourse.certificateUpdatedAt = certificate
      ? new Date()
      : myCourse.certificateUpdatedAt;

    await myCourse.save();

    return res.json({
      message: 'Purchased course updated successfully.',
      myCourse,
    });
  } catch (error) {
    console.error('Update myCourse error:', error);
    return res.status(500).json({ error: 'Failed to update purchased course.' });
  }
});

export default router;
