import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { listReports } from "../api/analysis.js";
import { startInterview, submitInterviewAnswer, completeInterview } from "../api/interview.js";
import { useSpeechRecognition, speak, stopSpeaking } from "../hooks/useSpeechRecognition.js";
import { Card, Chip, ScoreGauge, SectionEyebrow, Spinner, Icon } from "../components/ui.jsx";

const NUM_QUESTIONS_OPTIONS = [3, 5, 7];

export default function Interview() {
  const [searchParams] = useSearchParams();
  const resumeIdParam = searchParams.get("resume");
  const jdIdParam = searchParams.get("jd");

  const [phase, setPhase] = useState(resumeIdParam && jdIdParam ? "ready" : "select");
  const [selectedResumeId, setSelectedResumeId] = useState(resumeIdParam ? Number(resumeIdParam) : null);
  const [selectedJdId, setSelectedJdId] = useState(jdIdParam ? Number(jdIdParam) : null);
  const [selectedJobTitle, setSelectedJobTitle] = useState(null);

  const [reports, setReports] = useState(null);
  const [reportsError, setReportsError] = useState("");

  const [numQuestions, setNumQuestions] = useState(3);
  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [error, setError] = useState("");
  const [finalReport, setFinalReport] = useState(null);

  useEffect(() => {
    if (phase !== "select") return;
    listReports()
      .then((data) => setReports(data.filter((r) => r.resume_snapshot && r.jd_snapshot)))
      .catch(() => setReportsError("Couldn't load your past analyses."));
  }, [phase]);

  function pickReport(report) {
    setSelectedResumeId(report.resume_id);
    setSelectedJdId(report.jd_id);
    setSelectedJobTitle(report.jd_snapshot?.job_title || "this role");
    setPhase("ready");
  }

  async function handleStart() {
    setError("");
    setPhase("starting");
    try {
      const result = await startInterview(selectedResumeId, selectedJdId, numQuestions);
      setSessionId(result.session_id);
      setQuestions(result.questions);
      setCurrentIndex(0);
      setPhase("question");
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't start the interview. Please try again.");
      setPhase("ready");
    }
  }

  async function handleAllAnswered() {
    setPhase("completing");
    try {
      const report = await completeInterview(sessionId);
      setFinalReport(report);
      setPhase("results");
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't generate your final report. Please try again.");
      setPhase("question"); // let them retry completion by re-answering isn't ideal, but keep them unstuck
    }
  }

  if (phase === "select") {
    return (
      <PageShell title="AI Mock Interview">
        <Card>
          <h2 className="font-display mb-1 text-xl font-semibold text-ink">Choose what to practice for</h2>
          <p className="mb-5 text-sm text-ink/50">
            Pick one of your past resume + job analyses — the interview questions and feedback will be grounded in it.
          </p>
          {reportsError && <div className="mb-3 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{reportsError}</div>}
          {!reports ? (
            <Spinner label="Loading your analyses..." />
          ) : reports.length === 0 ? (
            <div className="text-sm text-ink/60">
              You don't have any completed analyses yet.{" "}
              <Link to="/analyze" className="font-medium text-pine-600 hover:underline">
                Run one first
              </Link>{" "}
              — the mock interview needs a resume and job description to generate relevant questions.
            </div>
          ) : (
            <div className="space-y-2">
              {reports.map((r) => (
                <button
                  key={r.id}
                  onClick={() => pickReport(r)}
                  className="flex w-full items-center justify-between rounded-lg border border-pine-100 px-4 py-3 text-left text-sm hover:bg-pine-50"
                >
                  <div>
                    <div className="font-medium text-ink">{r.jd_snapshot?.job_title || "Untitled role"}</div>
                    <div className="text-xs text-ink/40">{r.resume_snapshot?.full_name || "Resume"} · Match {r.match_score}%</div>
                  </div>
                  <span className="text-pine-600">→</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      </PageShell>
    );
  }

  if (phase === "ready" || phase === "starting") {
    return (
      <PageShell title="AI Mock Interview">
        <Card>
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-pine-50 text-pine-600">
            <Icon.Mic className="h-6 w-6" />
          </div>
          <h2 className="font-display mb-1 text-xl font-semibold text-ink">
            Ready for your mock interview{selectedJobTitle ? ` for ${selectedJobTitle}` : ""}?
          </h2>
          <p className="mb-5 text-sm text-ink/60">
            The AI interviewer will ask each question out loud. Answer by speaking into your microphone — your words
            appear live as you talk, just like a real video interview. You'll get full feedback at the end, not
            question by question, so answer naturally.
          </p>

          <BrowserSupportNotice />

          <div className="mb-5">
            <SectionEyebrow>Number of questions</SectionEyebrow>
            <div className="flex gap-2">
              {NUM_QUESTIONS_OPTIONS.map((n) => (
                <button
                  key={n}
                  onClick={() => setNumQuestions(n)}
                  className={`rounded-lg border px-4 py-1.5 text-sm font-medium transition ${
                    numQuestions === n
                      ? "border-pine-600 bg-pine-600 text-white"
                      : "border-pine-100 text-ink/60 hover:bg-pine-50"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ink/40">
              Each question uses one AI call to evaluate, plus one more to generate questions and one for your final
              report ({numQuestions + 2} total) — keep this in mind if you're on Gemini's free tier (20/day).
            </p>
          </div>

          {error && <div className="mb-4 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>}

          <button
            onClick={handleStart}
            disabled={phase === "starting"}
            className="w-full rounded-lg bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
          >
            {phase === "starting" ? "Preparing your interview..." : "Start interview"}
          </button>
        </Card>
      </PageShell>
    );
  }

  if (phase === "question") {
    return (
      <PageShell title="AI Mock Interview" bare>
        <QuestionRunner
          sessionId={sessionId}
          questions={questions}
          currentIndex={currentIndex}
          onNext={() => setCurrentIndex((i) => i + 1)}
          onAllAnswered={handleAllAnswered}
          error={error}
          setError={setError}
        />
      </PageShell>
    );
  }

  if (phase === "completing") {
    return (
      <PageShell title="AI Mock Interview">
        <Card>
          <Spinner label="Reviewing your full interview and writing feedback... (10-20s)" />
        </Card>
      </PageShell>
    );
  }

  if (phase === "results" && finalReport) {
    return (
      <PageShell title="AI Mock Interview">
        <ResultsView report={finalReport} />
      </PageShell>
    );
  }

  return null;
}

function PageShell({ title, children, bare }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-pine-100 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="text-sm font-medium text-pine-600 hover:underline">
            ← Dashboard
          </Link>
          <h1 className="font-display text-base font-semibold text-ink">{title}</h1>
        </div>
      </header>
      <main className={`mx-auto max-w-3xl px-6 ${bare ? "py-6" : "py-10"}`}>{children}</main>
    </div>
  );
}

function BrowserSupportNotice() {
  const supported = typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  if (supported) return null;
  return (
    <div className="mb-5 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-600">
      Your browser doesn't support live speech recognition (this works best in Chrome or Edge). You'll be able to
      type your answers instead.
    </div>
  );
}

/** Drives one question at a time: AI speaks it, person records (or types) an
 * answer, we submit it, then move on — the core "live interview" loop. */
function QuestionRunner({ sessionId, questions, currentIndex, onNext, onAllAnswered, error, setError }) {
  const { isSupported, isListening, finalText, interimText, start, stop } = useSpeechRecognition();
  const [hasSpoken, setHasSpoken] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState("");
  const startTimeRef = useRef(null);

  const question = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;

  useEffect(() => {
    setHasSpoken(false);
    setTypedAnswer("");
    stopSpeaking();
    speak(question, { onEnd: () => setHasSpoken(true) });
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  function handleRecordToggle() {
    if (isListening) {
      stop();
    } else {
      startTimeRef.current = Date.now();
      start();
    }
  }

  async function handleSubmit() {
    const transcript = isSupported ? (finalText + " " + interimText).trim() : typedAnswer.trim();
    if (!transcript) {
      setError("Please answer before continuing — speak into your mic or type your answer.");
      return;
    }
    if (isListening) stop();

    const durationSeconds = startTimeRef.current ? (Date.now() - startTimeRef.current) / 1000 : null;
    const wordCount = transcript.split(/\s+/).filter(Boolean).length;
    const wpm = durationSeconds && durationSeconds > 0 ? (wordCount / durationSeconds) * 60 : null;

    setError("");
    setSubmitting(true);
    try {
      await submitInterviewAnswer(sessionId, currentIndex, transcript, {
        wpm,
        duration_seconds: durationSeconds,
      });
      if (isLast) {
        onAllAnswered();
      } else {
        onNext();
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't save that answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const liveTranscript = (finalText + " " + interimText).trim();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {questions.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full ${i < currentIndex ? "bg-pine-500" : i === currentIndex ? "bg-pine-300" : "bg-pine-100"}`}
          />
        ))}
      </div>
      <div className="text-xs font-medium text-ink/40">
        Question {currentIndex + 1} of {questions.length}
      </div>

      <Card>
        <div className="mb-4 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pine-600 text-white">
            <Icon.Speaker className="h-4 w-4" />
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-pine-500">
              {hasSpoken ? "Interviewer asked" : "Interviewer is asking..."}
            </div>
            <p className="font-display text-lg text-ink">{question}</p>
          </div>
        </div>

        {isSupported ? (
          <div className="rounded-lg bg-pine-50/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-pine-500">Your answer</span>
              <button
                onClick={handleRecordToggle}
                disabled={submitting}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  isListening ? "bg-coral-500 text-white" : "bg-pine-600 text-white hover:bg-pine-700"
                }`}
              >
                <Icon.Mic className="h-4 w-4" />
                {isListening ? "Stop recording" : "Start speaking"}
              </button>
            </div>
            <p className="min-h-[3rem] text-sm text-ink/80">
              {liveTranscript || (
                <span className="text-ink/30">
                  {isListening ? "Listening..." : "Click \"Start speaking\" and answer the question aloud."}
                </span>
              )}
            </p>
            {isListening && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-coral-500">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral-500" />
                Recording
              </div>
            )}
          </div>
        ) : (
          <textarea
            rows={4}
            value={typedAnswer}
            onChange={(e) => setTypedAnswer(e.target.value)}
            placeholder="Type your answer..."
            className="w-full rounded-lg border border-pine-100 px-3 py-2 text-sm focus:border-pine-500 focus:outline-none focus:ring-1 focus:ring-pine-500"
          />
        )}

        {error && <div className="mt-3 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>}

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="mt-4 w-full rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Saving..." : isLast ? "Finish interview" : "Submit & next question"}
        </button>
      </Card>
    </div>
  );
}

function ResultsView({ report }) {
  const summary = report.summary_json || {};
  const answers = report.answers || [];

  const avg = (key) => {
    const vals = answers.map((a) => a.scores_json?.[key]).filter((v) => typeof v === "number");
    return vals.length ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) : 0;
  };

  return (
    <div className="space-y-8">
      <Card>
        <h2 className="font-display mb-1 text-xl font-semibold text-ink">Your interview report</h2>
        {summary.overall_impression && <p className="mb-5 text-sm text-ink/70">{summary.overall_impression}</p>}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <ScoreGauge score={avg("content_score")} label="Content" size={92} />
          <ScoreGauge score={avg("communication_score")} label="Communication" size={92} />
          <ScoreGauge score={avg("grammar_fluency_score")} label="Fluency" size={92} />
          <ScoreGauge score={avg("confidence_score")} label="Confidence" size={92} />
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {summary.top_strengths?.length > 0 && (
          <Card>
            <SectionEyebrow>Top strengths</SectionEyebrow>
            <ul className="space-y-1.5 text-sm text-ink/70">
              {summary.top_strengths.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <Icon.Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-500" />
                  {s}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {summary.top_improvements?.length > 0 && (
          <Card>
            <SectionEyebrow>Focus on next</SectionEyebrow>
            <ul className="space-y-1.5 text-sm text-ink/70">
              {summary.top_improvements.map((s, i) => (
                <li key={i} className="flex gap-2 text-coral-600">
                  •<span className="text-ink/70">{s}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {summary.readiness && (
        <Card>
          <SectionEyebrow>Readiness</SectionEyebrow>
          <p className="text-sm text-ink/80">{summary.readiness}</p>
        </Card>
      )}

      <div>
        <h3 className="font-display mb-3 text-lg font-semibold text-ink">Question-by-question breakdown</h3>
        <div className="space-y-4">
          {answers.map((a, i) => (
            <AnswerBreakdown key={i} index={i} answer={a} />
          ))}
        </div>
      </div>

      <div className="flex justify-center pt-2">
        <Link
          to="/interview"
          className="rounded-lg border border-pine-200 bg-pine-50 px-5 py-2 text-sm font-semibold text-pine-700 hover:bg-pine-100"
        >
          Practice again
        </Link>
      </div>
    </div>
  );
}

function AnswerBreakdown({ index, answer }) {
  const [expanded, setExpanded] = useState(false);
  const scores = answer.scores_json || {};
  const delivery = scores.delivery_metrics || {};

  return (
    <Card>
      <button onClick={() => setExpanded((e) => !e)} className="flex w-full items-start justify-between text-left">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-pine-500">Question {index + 1}</div>
          <div className="mt-0.5 font-medium text-ink">{answer.question}</div>
        </div>
        <span className="ml-3 shrink-0 text-ink/30">{expanded ? "−" : "+"}</span>
      </button>

      <div className="mt-3 flex flex-wrap gap-2">
        <Chip tone="neutral">Content {scores.content_score}/10</Chip>
        <Chip tone="neutral">Communication {scores.communication_score}/10</Chip>
        <Chip tone="neutral">Fluency {scores.grammar_fluency_score}/10</Chip>
        <Chip tone={scores.confidence_score >= 6 ? "pine" : "coral"}>Confidence {scores.confidence_score}/10</Chip>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-pine-100 pt-4 text-sm">
          <div>
            <SectionEyebrow>Your answer</SectionEyebrow>
            <p className="text-ink/70">{answer.transcript}</p>
          </div>
          {scores.feedback && (
            <div>
              <SectionEyebrow>Feedback</SectionEyebrow>
              <p className="text-ink/70">{scores.feedback}</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {scores.strength && (
              <div>
                <SectionEyebrow>Strength</SectionEyebrow>
                <p className="text-pine-700">{scores.strength}</p>
              </div>
            )}
            {scores.improvement && (
              <div>
                <SectionEyebrow>Improvement</SectionEyebrow>
                <p className="text-coral-600">{scores.improvement}</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-ink/40">
            {delivery.wpm != null && <span>{Math.round(delivery.wpm)} words/min</span>}
            {delivery.filler_word_count != null && <span>{delivery.filler_word_count} filler words</span>}
            {delivery.duration_seconds != null && <span>{Math.round(delivery.duration_seconds)}s</span>}
          </div>
        </div>
      )}
    </Card>
  );
}
