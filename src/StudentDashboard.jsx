import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';

const API_BASE_URL = 'http://localhost:5000';

function StudentDashboard() {
  const [myCourses, setMyCourses] = useState([]);
  const loggedUser = JSON.parse(localStorage.getItem('loggedUser') || 'null');
  const token = localStorage.getItem('token') || '';

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  useEffect(() => {
    const loadMyCourses = async () => {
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
      }
    };

    loadMyCourses();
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

  const downloadCertificate = (course) => {
    if (!course.certificate) {
      alert('Complete the course quiz first to unlock the certificate.');
      return;
    }

    const doc = new jsPDF('landscape');

    doc.setDrawColor(0);
    doc.setLineWidth(2);
    doc.rect(10, 10, 277, 190);

    doc.setFont('Times', 'Bold');
    doc.setFontSize(36);
    doc.text('Certificate of Completion', 148, 50, { align: 'center' });

    doc.setFontSize(18);
    doc.setFont('Times', 'Normal');
    doc.text('This certifies that', 148, 80, { align: 'center' });

    doc.setFontSize(28);
    doc.setFont('Times', 'Bold');
    doc.text(loggedUser?.name || 'Student', 148, 105, { align: 'center' });

    doc.setFontSize(18);
    doc.setFont('Times', 'Normal');
    doc.text('has successfully completed the course', 148, 125, {
      align: 'center',
    });

    doc.setFontSize(24);
    doc.setFont('Times', 'Bold');
    doc.text(course.courseTitle, 148, 145, { align: 'center' });

    doc.setFontSize(14);
    doc.setFont('Times', 'Normal');
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 148, 170, {
      align: 'center',
    });

    doc.save(`${course.courseTitle}-certificate.pdf`);
  };

  return (
    <section style={pageWrapper}>
      <div style={headerCard}>
        <h2 style={pageTitle}>Student Dashboard</h2>
        <h3 style={welcomeText}>Welcome, {loggedUser?.name}</h3>
      </div>

      <div style={sectionHeaderRow}>
        <h3 style={sectionTitle}>My Courses</h3>
      </div>

      {myCourses.length === 0 && (
        <p style={emptyStateText}>No courses enrolled yet.</p>
      )}

      {myCourses.map((course) => (
        <div key={course._id} style={courseCard}>
          <h4 style={courseTitle}>{course.courseTitle}</h4>
          <p style={courseDescription}>{course.courseDescription}</p>

          <div style={progressWrap}>
            <div style={progressBarBackground}>
              <div
                style={{
                  ...progressBarFill,
                  width: `${course.progress || 0}%`,
                }}
              ></div>
            </div>
            <small style={progressText}>
              Progress: {course.certificate ? 'Completed' : `${course.progress || 0}%`}
            </small>
          </div>

          {course.files?.length > 0 && (
            <button style={downloadBtn} onClick={() => downloadFiles(course)}>
              Download Files
            </button>
          )}

          {course.certificate && (
            <button
              style={certificateBtn}
              onClick={() => downloadCertificate(course)}
            >
              Download Certificate
            </button>
          )}

          {!course.certificate && course.quiz?.length > 0 && (
            <p style={quizHintText}>Complete the quiz from the courses page to get your certificate.</p>
          )}
        </div>
      ))}
    </section>
  );
}

const pageWrapper = {
  width: '100%',
  maxWidth: '980px',
  margin: '0 auto',
  padding: 'clamp(20px, 4vw, 40px)',
  color: '#1f1f1f',
};

const headerCard = {
  background:
    'linear-gradient(135deg, rgba(139,0,0,0.1) 0%, rgba(139,0,0,0.03) 70%)',
  border: '1px solid rgba(139,0,0,0.18)',
  borderRadius: '16px',
  padding: 'clamp(18px, 3vw, 28px)',
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.06)',
};

const pageTitle = {
  margin: 0,
  fontSize: 'clamp(1.6rem, 3vw, 2rem)',
  color: '#8B0000',
  letterSpacing: '0.2px',
};

const welcomeText = {
  marginTop: '10px',
  marginBottom: 0,
  fontSize: 'clamp(1.05rem, 2vw, 1.25rem)',
  fontWeight: 600,
};

const sectionHeaderRow = {
  marginTop: '26px',
  marginBottom: '10px',
};

const sectionTitle = {
  margin: 0,
  fontSize: 'clamp(1.2rem, 2.4vw, 1.45rem)',
  color: '#8B0000',
};

const emptyStateText = {
  marginTop: '12px',
  padding: '16px',
  borderRadius: '12px',
  background: '#fff7f7',
  border: '1px solid #f0d4d4',
  color: '#5f6368',
};

const courseCard = {
  background: '#ffffff',
  padding: 'clamp(16px, 2.5vw, 22px)',
  borderRadius: '14px',
  marginTop: '20px',
  border: '1px solid rgba(139,0,0,0.12)',
  boxShadow: '0 8px 22px rgba(0,0,0,0.07)',
};

const courseTitle = {
  marginTop: 0,
  marginBottom: '8px',
  color: '#8B0000',
  fontSize: 'clamp(1.05rem, 2.2vw, 1.2rem)',
};

const courseDescription = {
  marginTop: 0,
  marginBottom: '14px',
  lineHeight: 1.55,
  color: '#404040',
};

const progressWrap = {
  margin: '12px 0 14px',
};

const progressBarBackground = {
  height: '12px',
  background: '#f0e3e3',
  borderRadius: '999px',
  overflow: 'hidden',
  border: '1px solid rgba(139,0,0,0.15)',
};

const progressBarFill = {
  height: '12px',
  background: 'linear-gradient(90deg, #8B0000 0%, #b32020 100%)',
};

const progressText = {
  display: 'inline-block',
  marginTop: '8px',
  color: '#5a5a5a',
  fontWeight: 500,
};

const downloadBtn = {
  marginTop: '10px',
  padding: '9px 16px',
  background: '#8B0000',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  marginRight: '10px',
  fontWeight: 600,
  boxShadow: '0 6px 14px rgba(139,0,0,0.25)',
};

const certificateBtn = {
  marginTop: '10px',
  padding: '9px 16px',
  background: '#5f0f0f',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 600,
  boxShadow: '0 6px 14px rgba(95,15,15,0.24)',
};

const quizHintText = {
  marginTop: '12px',
  marginBottom: 0,
  color: '#b00020',
  fontWeight: 500,
};

export default StudentDashboard;
