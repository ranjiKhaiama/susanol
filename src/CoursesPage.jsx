import React, { useEffect, useMemo, useState } from 'react';

const API_BASE_URL = 'http://localhost:5000';

function CoursesPage({ goStudentDashboard }) {
  const [courses, setCourses] = useState([]);
  const [myCourses, setMyCourses] = useState([]);
  const [quizMode, setQuizMode] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [score, setScore] = useState(0);
  const [purchasingCourseId, setPurchasingCourseId] = useState('');
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const loggedUser = JSON.parse(localStorage.getItem('loggedUser') || 'null');
  const token = localStorage.getItem('token') || '';

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/courses`);
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || 'Failed to load courses');
        }

        const normalizedCourses = (Array.isArray(data) ? data : []).map(
          (course) => ({
            ...course,
            quiz: Array.isArray(course.quiz) ? course.quiz : [],
          })
        );

        setCourses(normalizedCourses);
      } catch {
        alert('Failed to load courses from server.');
      }
    };

    fetchCourses();
  }, []);

  useEffect(() => {
    const fetchMyCourses = async () => {
      if (!loggedUser || loggedUser.role !== 'student' || !token) {
        setMyCourses([]);
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/myCourses`, {
          headers: authHeaders,
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || 'Failed to load purchased courses');
        }

        setMyCourses(Array.isArray(data) ? data : []);
      } catch {
        setMyCourses([]);
        alert('Failed to load your purchased courses.');
      }
    };

    fetchMyCourses();
  }, [authHeaders, loggedUser, token]);

  const downloadFiles = (course) => {
    if (!course.files?.length) return;

    course.files.forEach((file) => {
      const a = document.createElement('a');
      a.href = file.content || file.url || '#';
      a.download = file.originalName || file.name || 'course-file';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  };

  const purchaseCourse = async (course) => {
    if (!loggedUser || loggedUser.role !== 'student' || !token) {
      alert('Login as a student first to purchase a course.');
      return;
    }

    if (
      !window.confirm(
        `Purchase "${course.title}" for ${formatPrice(course.price)}?`
      )
    ) {
      return;
    }

    setPurchasingCourseId(course._id);

    try {
      const res = await fetch(`${API_BASE_URL}/myCourses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ courseId: course._id }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Purchase failed');
        return;
      }

      const purchasedCourse = data.myCourse;
      if (purchasedCourse) {
        setMyCourses((prev) => {
          const exists = prev.find((item) => item._id === purchasedCourse._id);
          if (exists) return prev;
          return [purchasedCourse, ...prev];
        });
      }

      setCourses((prev) =>
        prev.map((item) =>
          item._id === course._id
            ? { ...item, students: (item.students || 0) + (res.status === 201 ? 1 : 0) }
            : item
        )
      );

      downloadFiles(course);
      alert(data.message || 'Purchase successful!');
    } catch {
      alert('Server error. Could not complete purchase.');
    } finally {
      setPurchasingCourseId('');
    }
  };

  const startQuiz = (myCourse) => {
    if (!myCourse.quiz || myCourse.quiz.length === 0) {
      alert('No quiz available for this course.');
      return;
    }

    setQuizMode(myCourse);
    setCurrentQuestion(0);
    setSelectedOption('');
    setScore(0);
  };

  const submitAnswer = async () => {
    if (!selectedOption) {
      alert('Select an option first.');
      return;
    }

    const question = quizMode.quiz[currentQuestion];
    const nextScore =
      selectedOption === question.answer ? score + 1 : score;

    if (currentQuestion + 1 < quizMode.quiz.length) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedOption('');
      setScore(nextScore);
      return;
    }

    setSubmittingQuiz(true);

    try {
      const passed = nextScore === quizMode.quiz.length;
      const progress = passed
        ? 100
        : Math.round((nextScore / quizMode.quiz.length) * 100);

      const res = await fetch(`${API_BASE_URL}/myCourses/${quizMode._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          progress,
          completed: passed,
          certificate: passed,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Failed to save quiz result.');
        return;
      }

      if (data.myCourse) {
        setMyCourses((prev) =>
          prev.map((item) =>
            item._id === data.myCourse._id ? data.myCourse : item
          )
        );
      }

      alert(
        passed
          ? `Quiz completed! Score: ${nextScore} / ${quizMode.quiz.length}`
          : `Quiz finished. Score: ${nextScore} / ${quizMode.quiz.length}. You need all answers correct to unlock the certificate.`
      );

      setQuizMode(null);
      setCurrentQuestion(0);
      setSelectedOption('');
      setScore(0);
    } catch {
      alert('Server error. Could not update quiz result.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  if (quizMode) {
    const question = quizMode.quiz[currentQuestion];
    const options = Array.isArray(question.options) && question.options.length > 0
      ? question.options
      : [question.a, question.b].filter(Boolean);

    return (
      <section style={quizPage}>
        <div style={quizCard}>
          <p style={quizEyebrow}>Course Quiz</p>
          <h2 style={quizTitle}>{quizMode.courseTitle || quizMode.title}</h2>
          <div style={quizMetaRow}>
            <span>
              Question {currentQuestion + 1} / {quizMode.quiz.length}
            </span>
            <span>Score: {score}</span>
          </div>
          <div style={progressTrack}>
            <div
              style={{
                ...progressFill,
                width: `${((currentQuestion + 1) / quizMode.quiz.length) * 100}%`,
              }}
            ></div>
          </div>
          <h3 style={quizQuestion}>{question.question}</h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 0' }}>
          {options.map((option, index) => (
            <li key={index} style={{ marginBottom: '12px' }}>
              <label style={optionCard(selectedOption === option)}>
                <input
                  type="radio"
                  name="option"
                  value={option}
                  checked={selectedOption === option}
                  onChange={(e) => setSelectedOption(e.target.value)}
                  style={{ marginRight: '12px' }}
                />{' '}
                {option}
              </label>
            </li>
          ))}
          </ul>
          <div style={quizActions}>
            <button
              style={purchaseBtn}
              onClick={submitAnswer}
              disabled={submittingQuiz}
            >
              {submittingQuiz
                ? 'Saving...'
                : currentQuestion + 1 === quizMode.quiz.length
                  ? 'Submit Quiz'
                  : 'Next'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div style={{ padding: '40px', maxWidth: '900px', margin: 'auto' }}>
      <h2>Available Courses</h2>

      {loggedUser?.role === 'student' && (
        <button style={dashboardBtn} onClick={goStudentDashboard}>
          My Courses
        </button>
      )}

      {courses.length === 0 && <p>No courses available.</p>}

      {courses.map((course) => {
        const purchasedCourse = myCourses.find(
          (item) => item.courseId === course._id || item.courseId?._id === course._id
        );

        return (
          <div key={course._id} style={courseCard}>
            <h3>{course.title}</h3>
            <p>{course.description}</p>
            <p>
              <b>Price:</b> {formatPrice(course.price)}
            </p>

            {!purchasedCourse ? (
              <button
                style={purchaseBtn}
                onClick={() => purchaseCourse(course)}
                disabled={purchasingCourseId === course._id}
              >
                {purchasingCourseId === course._id ? 'Processing...' : 'Purchase'}
              </button>
            ) : (
              <>
                <button
                  style={purchaseBtn}
                  onClick={() => downloadFiles(purchasedCourse)}
                >
                  Download Files
                </button>

                {purchasedCourse.quiz?.length > 0 && !purchasedCourse.certificate && (
                  <button
                    style={{ ...purchaseBtn, background: '#1976d2', marginLeft: '10px' }}
                    onClick={() => startQuiz(purchasedCourse)}
                  >
                    Take Quiz
                  </button>
                )}

                {purchasedCourse.certificate && (
                  <p style={{ marginTop: '12px', color: '#2e7d32', fontWeight: 600 }}>
                    Course completed. Certificate is available in your dashboard.
                  </p>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

const formatPrice = (price) => {
  if (price === undefined || price === null || price === '' || price === 'Free') {
    return 'Free';
  }

  return `৳${price}`;
};

const courseCard = {
  background: 'white',
  padding: '20px',
  borderRadius: '10px',
  boxShadow: '0 3px 8px rgba(0,0,0,0.08)',
  marginTop: '20px',
};

const purchaseBtn = {
  marginTop: '10px',
  padding: '8px 16px',
  background: '#4CAF50',
  color: 'white',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
};

const dashboardBtn = {
  marginBottom: '20px',
  padding: '8px 16px',
  background: '#1976d2',
  color: 'white',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
};

const quizPage = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '40px 20px',
};

const quizCard = {
  width: '100%',
  maxWidth: '820px',
  background: '#fff',
  padding: '32px',
  borderRadius: '18px',
  boxShadow: '0 16px 40px rgba(0,0,0,0.08)',
  border: '1px solid rgba(107, 15, 26, 0.12)',
};

const quizEyebrow = {
  margin: 0,
  fontSize: '0.9rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: '#8b0000',
};

const quizTitle = {
  marginTop: '8px',
  marginBottom: '10px',
};

const quizMetaRow = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: '12px',
  flexWrap: 'wrap',
  color: '#5a5a5a',
  fontWeight: 600,
};

const progressTrack = {
  height: '10px',
  marginTop: '18px',
  borderRadius: '999px',
  background: '#f1dede',
  overflow: 'hidden',
};

const progressFill = {
  height: '100%',
  background: 'linear-gradient(90deg, #8b0000 0%, #c44b4b 100%)',
};

const quizQuestion = {
  marginTop: '24px',
  marginBottom: 0,
};

const optionCard = (isSelected) => ({
  display: 'flex',
  alignItems: 'center',
  padding: '14px 16px',
  borderRadius: '12px',
  border: isSelected ? '1px solid #8b0000' : '1px solid #dfd4d4',
  background: isSelected ? '#fff6f6' : '#fcfcfc',
  cursor: 'pointer',
  fontWeight: 500,
});

const quizActions = {
  marginTop: '24px',
  display: 'flex',
  justifyContent: 'flex-end',
};

export default CoursesPage;
