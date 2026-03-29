import React from 'react';

function Navbar({
  goHome,
  goCourses,
  goLogin,
  goSignup,
  goTuition,
  goDashboard,
  goStudentDashboard,
}) {
  const loggedUser = JSON.parse(localStorage.getItem('loggedUser'));

  return (
    <nav className="navbar">
      <h2 className="logo" onClick={goHome}>
        Dokkhify
      </h2>
      <ul className="nav-links">
        <li onClick={goHome}>Home</li>

        {/* Courses link for everyone */}
        <li onClick={goCourses}>Courses</li>

        {/* Student dashboard link */}
        {loggedUser?.role === 'student' && (
          <li onClick={goStudentDashboard}>My Courses</li>
        )}

        <li onClick={goTuition}>Tuition</li>

        {/* Login / Signup if not logged in */}
        {!loggedUser ? (
          <>
            <li onClick={goLogin}>Login</li>
            <li>
              <button className="signup" onClick={goSignup}>
                Sign Up
              </button>
            </li>
          </>
        ) : (
          <li
            onClick={() => {
              localStorage.removeItem('loggedUser');
              localStorage.removeItem('authUser');
              localStorage.removeItem('token');
              goHome();
            }}
          >
            Logout
          </li>
        )}
      </ul>
    </nav>
  );
}

export default Navbar;
