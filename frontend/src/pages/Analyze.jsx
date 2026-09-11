import { useState } from "react";
import { Link } from "react-router-dom";
import { uploadResume, createJobDescription, runAnalysis } from "../api/analysis.js";
import {
  generateRoadmap,
  generateResumeSuggestions,
  generateCoverLetter,
  generateProjectRecommendations,
  generateSkillGapExplanations,
} from "../api/content.js";
import { Card, Chip, ScoreGauge, SectionEyebrow, Spinner, Icon } from "../components/ui.jsx";

/** Formats an API error consistently — rate-limit errors (very common on Gemini's
 * free tier) get a distinct, empathetic prefix instead of looking like a bug. */
function formatApiError(err, fallback) {
  const detail = err.response?.data?.detail;
  if (err.response?.status === 429) {
    return "⏳ " + (detail || "Rate limit hit — please wait a bit and try again.");
  }
  if (err.response?.status === 401 && detail?.includes("Gemini")) {
    return "🔑 " + detail;
  }
  return detail || fallback;
}

export default function Analyze() {
  const [file, setFile] = useState(null);
  const [jdText, setJdText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setReport(null);

    if (!file) {
      setError("Please choose a resume file (PDF or .txt).");
      return;
    }
    if (jdText.trim().length < 30) {
      setError("Please paste the full job description (looks too short).");
      return;
    }

    setLoading(true);
    try {
      const resume = await uploadResume(file);
      const jd = await createJobDescription(jdText);
      const result = await runAnalysis(resume.id, jd.id);
      setReport(result);
    } catch (err) {
      setError(formatApiError(err, "Something went wrong. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-pine-100 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="text-sm font-medium text-pine-600 hover:underline">
            ← Dashboard
          </Link>
          <h1 className="font-display text-base font-semibold text-ink">Resume + Job Analysis</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        {!report && (
          <Card>
            <h2 className="font-display mb-1 text-xl font-semibold text-ink">Let's take a look</h2>
            <p className="mb-6 text-sm text-ink/50">
              Upload your resume and paste the job you're aiming for — we'll break down the match in a few seconds.
            </p>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-ink/70">Resume (PDF or .txt)</label>
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-ink/60 file:mr-4 file:rounded-lg file:border-0 file:bg-pine-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-pine-700 hover:file:bg-pine-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-ink/70">Job description</label>
                <textarea
                  rows={8}
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Paste the full job posting here..."
                  className="w-full rounded-lg border border-pine-100 px-3 py-2 text-sm focus:border-pine-500 focus:outline-none focus:ring-1 focus:ring-pine-500"
                />
              </div>

              {error && <div className="rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
              >
                {loading ? "Analyzing... (can take 10-20s)" : "Run analysis"}
              </button>
            </form>
          </Card>
        )}

        {report && (
          <>
            <button
              onClick={() => setReport(null)}
              className="mb-6 text-sm font-medium text-pine-600 hover:underline"
            >
              ← Start a new analysis
            </button>
            <ReportView report={report} />
          </>
        )}
      </main>
    </div>
  );
}

function FeatureHeading({ number, title, subtitle }) {
  return (
    <div className="mb-3 flex items-start gap-3">
      <span className="font-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pine-600 text-xs font-semibold text-white">
        {number}
      </span>
      <div>
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        <p className="text-sm text-ink/50">{subtitle}</p>
      </div>
    </div>
  );
}

function ReportView({ report }) {
  const detail = report.missing_skills_json || {};
  const gaps = detail.skill_gap?.ranked_gaps || [];
  const issues = detail.ats_issues || [];
  const matched = detail.match_detail?.matched_required_skills || [];
  const resume = report.resume_snapshot || {};
  const jd = report.jd_snapshot || {};

  return (
    <div className="space-y-10">
      {/* 1. Resume Analysis */}
      <section>
        <FeatureHeading number="1" title="Resume Analysis" subtitle="What we found in your uploaded resume" />
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Icon.Resume className="h-5 w-5 text-pine-600" />
            <span className="font-semibold text-ink">{resume.full_name || "Your resume"}</span>
          </div>
          {resume.summary && <p className="mb-4 text-sm text-ink/70">{resume.summary}</p>}
          <SectionEyebrow>Skills detected</SectionEyebrow>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {(resume.skills || []).length > 0 ? (
              resume.skills.map((s, i) => <Chip key={i}>{s}</Chip>)
            ) : (
              <span className="text-sm text-ink/40">No skills detected.</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <SectionEyebrow>Experience</SectionEyebrow>
              <span className="font-tabular text-sm text-ink/70">
                {(resume.experience || []).length} entries found
              </span>
            </div>
            <div>
              <SectionEyebrow>Education</SectionEyebrow>
              <span className="font-tabular text-sm text-ink/70">
                {(resume.education || []).length} entries found
              </span>
            </div>
          </div>
        </Card>
      </section>

      {/* 2. Job Description Analysis */}
      <section>
        <FeatureHeading number="2" title="Job Description Analysis" subtitle="What this job is really asking for" />
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Icon.Target className="h-5 w-5 text-pine-600" />
            <span className="font-semibold text-ink">{jd.job_title || "Target role"}</span>
          </div>
          <SectionEyebrow>Required skills</SectionEyebrow>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {(jd.required_skills || []).length > 0 ? (
              jd.required_skills.map((s, i) => <Chip key={i} tone="gold">{s}</Chip>)
            ) : (
              <span className="text-sm text-ink/40">None detected.</span>
            )}
          </div>
          <SectionEyebrow>Preferred skills</SectionEyebrow>
          <div className="flex flex-wrap gap-1.5">
            {(jd.preferred_skills || []).length > 0 ? (
              jd.preferred_skills.map((s, i) => <Chip key={i}>{s}</Chip>)
            ) : (
              <span className="text-sm text-ink/40">None detected.</span>
            )}
          </div>
        </Card>
      </section>

      {/* 3. ATS & Job Match Score */}
      <section>
        <FeatureHeading
          number="3"
          title="ATS Compatibility & Job Match"
          subtitle="How parseable your resume is, and how well it fits this job"
        />
        <Card>
          <div className="flex flex-col items-center justify-around gap-6 sm:flex-row">
            <ScoreGauge score={report.ats_score} label="ATS Compatibility" sublabel="Resume formatting quality" />
            <ScoreGauge score={report.match_score} label="Job Match" sublabel="Overlap with this job's skills" />
          </div>
        </Card>

        {issues.length > 0 && (
          <Card className="mt-4">
            <SectionEyebrow>Formatting issues to fix</SectionEyebrow>
            <ul className="space-y-1.5 text-sm text-ink/70">
              {issues.map((issue, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-coral-500">•</span>
                  {issue}
                </li>
              ))}
            </ul>
          </Card>
        )}

        {matched.length > 0 && (
          <Card className="mt-4">
            <SectionEyebrow>Required skills you already have</SectionEyebrow>
            <div className="flex flex-wrap gap-1.5">
              {matched.map((s, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full bg-pine-50 px-2.5 py-1 text-xs font-medium text-pine-700">
                  <Icon.Check className="h-3 w-3" />
                  {s}
                </span>
              ))}
            </div>
          </Card>
        )}
      </section>

      {/* 4. Skill Gap Analysis */}
      <section>
        <FeatureHeading number="4" title="Skill Gap Analysis" subtitle="What's missing, ranked by priority" />
        {gaps.length > 0 ? (
          <SkillGapView reportId={report.id} initialGaps={gaps} />
        ) : (
          <Card>
            <p className="text-sm text-ink/60">No gaps found — your resume covers everything this job asks for. 🎉</p>
          </Card>
        )}
      </section>

      {/* 5. Roadmap */}
      <section>
        <FeatureHeading number="5" title="30/60/90-Day Roadmap" subtitle="A concrete plan to close the gap" />
        <GeneratedBlock reportId={report.id} generator={generateRoadmap} label="Generate my 30/60/90-day roadmap">
          {(data) => <RoadmapView data={data} />}
        </GeneratedBlock>
      </section>

      {/* 6. Resume Suggestions */}
      <section>
        <FeatureHeading number="6" title="Resume Suggestions" subtitle="Specific edits to strengthen your resume" />
        <GeneratedBlock reportId={report.id} generator={generateResumeSuggestions} label="Generate resume suggestions">
          {(data) => <SuggestionsView data={data} />}
        </GeneratedBlock>
      </section>

      {/* 7. Cover Letter */}
      <section>
        <FeatureHeading number="7" title="Cover Letter" subtitle="Tailored to your resume and this job" />
        <GeneratedBlock reportId={report.id} generator={generateCoverLetter} label="Generate my cover letter">
          {(data) => <CoverLetterView text={data} />}
        </GeneratedBlock>
      </section>

      {/* 8. Project Recommendations */}
      <section>
        <FeatureHeading number="8" title="Project Ideas" subtitle="Portfolio projects that close your skill gap" />
        <GeneratedBlock reportId={report.id} generator={generateProjectRecommendations} label="Generate project ideas">
          {(data) => <ProjectsView data={data} />}
        </GeneratedBlock>
      </section>

      {/* 9. Mock Interview */}
      <section>
        <FeatureHeading number="9" title="AI Mock Interview" subtitle="Practice live and get scored on content, fluency & confidence" />
        <Card>
          <p className="mb-4 text-sm text-ink/60">
            Ready to practice out loud? The AI interviewer will ask questions grounded in this exact resume and job,
            then give you a full feedback report at the end.
          </p>
          <Link
            to={`/interview?resume=${report.resume_id}&jd=${report.jd_id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700"
          >
            <Icon.Mic className="h-4 w-4" />
            Start mock interview
          </Link>
        </Card>
      </section>
    </div>
  );
}

/** Shared "generate on demand" wrapper for the four Step 3 AI features — each costs
 * an LLM call, so we don't run them automatically; the person opts in per feature. */
/** Skill Gap section: shows the flat priority list immediately (no LLM needed),
 * and offers an on-demand "Explain these skills" step that turns each gap into
 * a plain-language card — what it is, why this job wants it, how to start. */
function SkillGapView({ reportId, initialGaps }) {
  const [gaps, setGaps] = useState(initialGaps);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const hasExplanations = gaps.some((g) => g.what_it_is);

  async function handleExplain() {
    setError("");
    setLoading(true);
    try {
      const result = await generateSkillGapExplanations(reportId);
      setGaps(result.ranked_gaps || gaps);
      setExpanded(true);
    } catch (err) {
      setError(formatApiError(err, "Couldn't generate explanations right now. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <div className="space-y-2">
        {gaps.map((g, i) => (
          <div key={i} className="rounded-lg bg-pine-50/60 px-3 py-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium capitalize text-ink">{g.skill}</span>
              <Chip tone={g.priority === "high" ? "coral" : "gold"}>{g.priority}</Chip>
            </div>
            {expanded && g.what_it_is && (
              <div className="mt-2 space-y-1.5 border-t border-pine-100 pt-2 text-ink/70">
                <p>
                  <span className="font-semibold text-ink/50">What it is — </span>
                  {g.what_it_is}
                </p>
                <p>
                  <span className="font-semibold text-ink/50">Why this job wants it — </span>
                  {g.why_it_matters}
                </p>
                <p>
                  <span className="font-semibold text-ink/50">How to start — </span>
                  {g.how_to_start}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {expanded && gaps.some((g) => !g.what_it_is) && (
        <p className="mt-3 text-xs text-ink/40">
          Showing detailed explanations for your top priority skills. The rest are listed above without detail to keep things fast.
        </p>
      )}

      {error && <div className="mt-3 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>}

      {!hasExplanations && (
        <div className="mt-4 border-t border-pine-100 pt-4">
          {loading ? (
            <Spinner label="Explaining each skill... (10-20s)" />
          ) : (
            <button
              onClick={handleExplain}
              className="rounded-lg border border-pine-200 bg-pine-50 px-4 py-2 text-sm font-semibold text-pine-700 transition hover:bg-pine-100"
            >
              Explain these skills
            </button>
          )}
          <p className="mt-1.5 text-xs text-ink/40">
            Not sure what some of these mean? We'll explain what each one is, why this job wants it, and how to start learning it.
          </p>
        </div>
      )}
    </Card>
  );
}

/** Shared "generate on demand" wrapper for the four Step 3 AI features — each costs
 * an LLM call, so we don't run them automatically; the person opts in per feature. */
function GeneratedBlock({ reportId, generator, label = "Generate", children }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setError("");
    setLoading(true);
    try {
      const result = await generator(reportId);
      setData(result);
    } catch (err) {
      setError(formatApiError(err, "Couldn't generate this right now. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  if (data) return children(data);

  return (
    <Card>
      {error && <div className="mb-3 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>}
      {loading ? (
        <Spinner label={`${label}... (10-20s)`} />
      ) : (
        <button
          onClick={handleGenerate}
          className="rounded-lg border border-pine-200 bg-pine-50 px-4 py-2 text-sm font-semibold text-pine-700 transition hover:bg-pine-100"
        >
          {label}
        </button>
      )}
    </Card>
  );
}

function RoadmapView({ data }) {
  const phases = [
    { key: "phase_30_days", label: "First 30 days" },
    { key: "phase_60_days", label: "Next 60 days" },
    { key: "phase_90_days", label: "By 90 days" },
  ];
  return (
    <Card>
      {data.headline && <p className="mb-5 text-sm font-medium text-pine-700">✨ {data.headline}</p>}
      <div className="relative space-y-6 border-l-2 border-pine-100 pl-6">
        {phases.map(({ key, label }, i) => {
          const phase = data[key];
          if (!phase) return null;
          return (
            <div key={key} className="relative">
              <span className="absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-pine-600 ring-4 ring-white" />
              <div className="font-tabular mb-0.5 text-xs font-semibold uppercase tracking-wide text-pine-500">
                {label}
              </div>
              <div className="mb-2 font-medium text-ink">{phase.focus}</div>
              <ul className="space-y-1 text-sm text-ink/70">
                {(phase.tasks || []).map((t, j) => (
                  <li key={j} className="flex gap-2">
                    <Icon.Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-500" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function SuggestionsView({ data }) {
  return (
    <div className="space-y-3">
      {data.overall_impression && (
        <Card>
          <p className="text-sm text-ink/70">{data.overall_impression}</p>
        </Card>
      )}
      {(data.suggestions || []).map((s, i) => (
        <Card key={i}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-pine-500">{s.section}</div>
          <div className="mb-2 text-sm text-coral-600">{s.issue}</div>
          <div className="text-sm text-ink/80">{s.suggestion}</div>
        </Card>
      ))}
    </div>
  );
}

function CoverLetterView({ text }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(text || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-pine-500">Ready to send</span>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-pine-200 px-3 py-1.5 text-xs font-medium text-pine-700 hover:bg-pine-50"
        >
          <Icon.Copy className="h-3.5 w-3.5" />
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <div className="whitespace-pre-wrap font-display text-[15px] leading-relaxed text-ink/90">{text}</div>
    </Card>
  );
}

function ProjectsView({ data }) {
  const diffTone = { beginner: "pine", intermediate: "gold", advanced: "coral" };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(data.projects || []).map((p, i) => (
        <Card key={i}>
          <div className="mb-2 flex items-start justify-between gap-2">
            <span className="font-semibold text-ink">{p.title}</span>
            <Chip tone={diffTone[p.difficulty] || "neutral"}>{p.difficulty}</Chip>
          </div>
          <p className="mb-3 text-sm text-ink/60">{p.description}</p>
          <div className="flex flex-wrap gap-1.5">
            {(p.skills_practiced || []).map((s, j) => (
              <Chip key={j}>{s}</Chip>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
