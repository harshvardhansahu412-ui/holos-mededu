import React from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Brain,
  GraduationCap,
  FileText,
  ClipboardCheck,
  ArrowRight,
  ShieldCheck,
  PlayCircle
} from "lucide-react";

import holosLogo from "./assets/holos-mededu-logo.webp";
import medBuddy from "./assets/medbuddy.webp";
import "./public-home.css";

const courses = [
  "MBBS",
  "BPT",
  "MPT",
  "B.Sc Nursing",
  "GNM",
  "B.Pharm",
  "BDS",
  "BAMS",
  "Other Allied Health Courses"
];

const features = [
  {
    icon: BookOpen,
    title: "Structured Learning",
    description: "Organised subjects, units and chapters for medical students."
  },
  {
    icon: FileText,
    title: "Study Materials",
    description: "Access educational notes and learning resources."
  },
  {
    icon: ClipboardCheck,
    title: "MCQ Practice",
    description: "Test your knowledge with subject-wise practice questions."
  },
  {
    icon: Brain,
    title: "MedBuddy AI",
    description: "Your intelligent medical learning companion."
  }
];

export default function PublicHome() {
  const navigate = useNavigate();

  return (
    <div className="public-home">

      <header className="public-navbar">
        <div className="public-brand">
          <img src={holosLogo} alt="HOLOS MedEdu Logo" />
          <div>
            <strong>HOLOS <span>MedEdu</span></strong>
            <small>MAKING MEDICAL LEARNING SIMPLE</small>
          </div>
        </div>

        <nav className="public-nav-links">
          <a href="#courses">Courses</a>
          <a href="#features">Features</a>
          <a href="#about">About Us</a>
        </nav>

        <div className="public-nav-actions">
          <button
            className="public-login"
            onClick={() => navigate("/login")}
          >
            Login
          </button>

          <button
            className="public-register"
            onClick={() => navigate("/register")}
          >
            Get Started <ArrowRight size={16} />
          </button>
        </div>
      </header>

      <main>

        <section className="public-hero">
          <div className="public-hero-content">

            <span className="public-badge">
              <GraduationCap size={15} />
              YOUR MEDICAL LEARNING PLATFORM
            </span>

            <h1>
              Learn Medical Sciences.
              <span> Build Your Future.</span>
            </h1>

            <p>
              Empowering medical and healthcare students with
              structured learning, study materials, MCQ practice
              and intelligent learning assistance.
            </p>

            <div className="public-hero-buttons">
              <button
                className="public-primary-btn"
                onClick={() => navigate("/register")}
              >
                Start Learning <ArrowRight size={18} />
              </button>

              <button
                className="public-secondary-btn"
                onClick={() => navigate("/login")}
              >
                Student Login
              </button>
            </div>

            <div className="public-trust">
              <ShieldCheck size={17} />
              Designed for Medical & Healthcare Students
            </div>

          </div>

          <div className="public-hero-visual">
            <div className="public-visual-card">
              <span>MEET YOUR LEARNING COMPANION</span>
              <img src={medBuddy} alt="MedBuddy - HOLOS MedEdu mascot" />
              <p className="public-medbuddy-title">
  Hi, I'm MedBuddy!
</p>
              <p>Let's make medical learning simple.</p>
            </div>
          </div>
        </section>

        <section className="public-section" id="courses">
          <div className="public-section-heading">
            <span>LEARN WITH HOLOS</span>
            <h2>Explore Our Courses</h2>
            <p>
              A learning ecosystem for students across medical
              and allied healthcare disciplines.
            </p>
          </div>

          <div className="public-course-grid">
            {courses.map((course, index) => (
              <div className="public-course-card" key={course}>
                <div className="public-course-icon">
                  <GraduationCap size={23} />
                </div>
                <h3>{course}</h3>
                <span>Explore learning resources</span>
                <button onClick={() => navigate("/register")}>
                  Explore <ArrowRight size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="public-features" id="features">
          <div className="public-section-heading">
            <span>THE HOLOS EXPERIENCE</span>
            <h2>Everything You Need to Learn Better</h2>
            <p>
              Learn, practise, revise and track your academic progress.
            </p>
          </div>

          <div className="public-feature-grid">
            {features.map(({ icon: Icon, title, description }) => (
              <div className="public-feature-card" key={title}>
                <div className="public-feature-icon">
                  <Icon size={25} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="public-about" id="about">
          <div>
            <span>ABOUT HOLOS MEDEDU</span>
            <h2>Making Medical Learning Simple.</h2>
            <p>
              HOLOS MedEdu is a digital learning platform focused
              on simplifying medical education through organised
              academic content, practice tools and technology.
            </p>

            <button onClick={() => navigate("/register")}>
              Join HOLOS MedEdu <ArrowRight size={17} />
            </button>
          </div>

          <div className="public-about-visual">
            <PlayCircle size={58} />
            <strong>Learn. Practise. Grow.</strong>
            <span>Your journey towards better learning starts here.</span>
          </div>
        </section>

      </main>

      <footer className="public-footer">
        <div className="public-brand">
          <img src={holosLogo} alt="HOLOS MedEdu" />
          <div>
            <strong>HOLOS <span>MedEdu</span></strong>
            <small>MAKING MEDICAL LEARNING SIMPLE</small>
          </div>
        </div>

        <p>© {new Date().getFullYear()} HOLOS MedEdu. All rights reserved.</p>
      </footer>

    </div>
  );
}
