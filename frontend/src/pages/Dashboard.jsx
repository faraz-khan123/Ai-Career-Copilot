import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Icon, Chip } from "../components/ui.jsx";

const FEATURES = [
  { title: "Resume Analysis", desc: "See exactly what we found in your resume — skills, experience, education.", icon: Icon.Resume, to: "/analyze" },
  { title: "Job Description Analysis", desc: "Understand exactly what a job is really asking for.", icon: Icon.Target, to: "/analyze" },
  { title: "ATS & Job Match Score", desc: "Two clear scores: is your resume readable, and does it fit this job.", icon: Icon.Gauge, to: "/analyze" },
  { title: "Skill Gap Analysis", desc: "The exact skills standing between you and this job, ranked by priority.", icon: Icon.Puzzle, to: "/analyze" },
  { title: "30/60/90-Day Roadmap", desc: "A concrete plan to close your skill gap, phase by phase.", icon: Icon.Map, to: "/analyze" },
  { title: "Resume Suggestions", desc: "Specific line edits to strengthen your resume for this job.", icon: Icon.Hammer, to: "/analyze" },
  { title: "Cover Letter Generator", desc: "A tailored cover letter, grounded in your real experience.", icon: Icon.Mail, to: "/analyze" },
  { title: "Project Ideas", desc: "Portfolio projects that close your specific skill gaps.", icon: Icon.Hammer, to: "/analyze" },
  { title: "AI Mock Interview", desc: "Practice live and get scored on content, fluency & confidence.", icon: Icon.Mic, to: "/interview" },
];

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="border-b border-pine-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">🌱</span>
            <div>
              <h1 className="font-display text-base font-semibold text-ink">AI Career Co-Pilot</h1>
              <p className="text-xs text-ink/40">Welcome back, {user?.name}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-pine-100 px-4 py-1.5 text-sm font-medium text-ink/60 hover:bg-pine-50"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="font-display mb-1 text-2xl font-semibold text-ink">Your career dashboard</h2>
        <p className="mb-8 text-sm text-ink/50">
          Upload a resume and a job description once — every feature below runs off that same analysis.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const IconComp = f.icon;
            const card = (
              <div
                className={`h-full rounded-2xl border border-pine-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,51,43,0.04)] transition ${
                  f.comingSoon ? "opacity-60" : "hover:-translate-y-0.5 hover:shadow-md"
                }`}
              >
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-pine-50 text-pine-600">
                    <IconComp className="h-4.5 w-4.5" />
                  </div>
                  {f.comingSoon ? (
                    <Chip tone="ghost">Coming in Step 4</Chip>
                  ) : (
                    <Chip tone="pine">Live</Chip>
                  )}
                </div>
                <h3 className="font-semibold text-ink">{f.title}</h3>
                <p className="mt-1 text-sm text-ink/50">{f.desc}</p>
              </div>
            );
            return f.to ? (
              <Link key={f.title} to={f.to}>
                {card}
              </Link>
            ) : (
              <div key={f.title}>{card}</div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
