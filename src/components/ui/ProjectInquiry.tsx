import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";

const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY?.trim();

export default function ProjectInquiry({ email }: { email?: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessKey || status === "sending") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    const sector = String(fields.get("sector") ?? "").trim();
    for (const [field, value] of [
      ["name", name],
      ["sector", sector],
    ]) {
      if (value) continue;
      const input = form.elements.namedItem(field) as HTMLInputElement;
      input.value = "";
      input.reportValidity();
      return;
    }

    setStatus("sending");
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: "New Nizam project inquiry",
          name,
          email: String(fields.get("email") ?? "").trim(),
          "Brand sector": sector,
          botcheck: fields.has("botcheck"),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true)
        throw Error("Submission failed");
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <form className="project-inquiry" onSubmit={submit}>
      <label>
        Name
        <input name="name" autoComplete="name" maxLength={120} required />
      </label>
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
        />
      </label>
      <label>
        Brand sector
        <input
          name="sector"
          placeholder="e.g. Fashion or technology"
          maxLength={120}
          required
        />
      </label>
      <input
        type="checkbox"
        name="botcheck"
        hidden
        tabIndex={-1}
        autoComplete="off"
      />
      <button
        className="talk"
        type="submit"
        disabled={!accessKey || status === "sending"}
      >
        {status === "sending" ? "Sending…" : "Submit inquiry"}{" "}
        <ArrowUpRight size={18} aria-hidden="true" />
      </button>
      <div className="inquiry-feedback" role="status">
        {!accessKey && (
          <>
            Online submissions are currently unavailable.
            {email && (
              <>
                {" "}
                <a href={`mailto:${email}`}>Email us directly.</a>
              </>
            )}
          </>
        )}
        {status === "sent" && "Thanks. Your inquiry has been sent."}
        {status === "error" && (
          <>
            We couldn’t send your inquiry. Please try again.
            {email && (
              <>
                {" "}
                <a href={`mailto:${email}`}>Email us directly.</a>
              </>
            )}
          </>
        )}
      </div>
    </form>
  );
}
