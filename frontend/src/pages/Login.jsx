import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Login failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mb-2 text-2xl">🌱</div>
          <h1 className="font-display text-2xl font-semibold text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-ink/50">Pick up your career prep where you left off</p>
        </div>

        <div className="rounded-2xl border border-pine-100 bg-white p-8 shadow-[0_1px_2px_rgba(15,51,43,0.04)]">
          {error && (
            <div className="mb-4 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink/70">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-pine-100 px-3 py-2 text-sm focus:border-pine-500 focus:outline-none focus:ring-1 focus:ring-pine-500"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink/70">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-pine-100 px-3 py-2 text-sm focus:border-pine-500 focus:outline-none focus:ring-1 focus:ring-pine-500"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
            >
              {submitting ? "Logging in..." : "Log in"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-ink/50">
          Don't have an account?{" "}
          <Link to="/register" className="font-medium text-pine-600 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
