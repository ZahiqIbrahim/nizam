import ParticleHands from "@/components/ui/ParticleHands";
import { useSpirit } from "@/components/ui/useSpirit";
import HeroWordmark from "@/components/ui/HeroWordmark";
import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import { ArrowUpRight, ChevronDown, Menu, X, Copy, Check } from "lucide-react";
import ParticleNight, { paintingOpacity } from "@/components/ui/ParticleNight";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

const services = [
  [
    "Software Development",
    "Website Development",
    "Mobile App Development",
    "Web Application Development",
    "Custom Software & Tools",
    "Business Automation",
  ],
  [
    "Digital Marketing",
    "Social Media Management",
    "Social Media Growth",
    "Paid Advertising",
    "Product & Brand Promotion",
    "Digital Marketing Strategy",
  ],
  [
    "Content Production",
    "Video Editing",
    "Short-Form Content (Reels, Shorts)",
    "Long-Form Content",
    "Graphic Design & Carousel Posts",
    "AI Content Creation",
  ],
  [
    "AI Solutions",
    "AI Integration",
    "AI Agents & Chatbots",
    "RAG & Knowledge Base Systems",
    "Custom AI Systems",
    "AI Workflow Automation",
  ],
];
const email = import.meta.env.VITE_CONTACT_EMAIL || "hello@nizam.example";
const names = ["Home", ...services.map((s) => s[0]), "About"];
const ids = names.map((n) => n.toLowerCase().replaceAll(" ", "-"));
function Wordmark() {
  return (
    <span className="word" aria-label="nizam">
      n<span>ı</span>z
      <b style={{ marginLeft: ".028em", fontWeight: "inherit" }}>a</b>m
    </span>
  );
}
function Emblem() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="-20 -20 40 40"
      fill="none"
      stroke="var(--gold)"
      strokeWidth="1.45"
      aria-hidden
    >
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse
          key={i}
          rx="5"
          ry="10"
          cy="-9"
          transform={"rotate(" + 30 * i + ")"}
        />
      ))}
    </svg>
  );
}

function App() {
  const progress = useRef(0);
  const spirit = useSpirit();
  const updateTitle = useRef<(value: number) => void>(() => {});
  const updateHands = useRef<(progress: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  function contact() {
    setMenu(false);
    setCopied(false);
    dialog.current?.showModal();
  }
  function go(index: number) {
    setMenu(false);
    document.getElementById(ids[index])?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    const panels = Array.from(
      document.querySelectorAll<HTMLElement>("article"),
    );
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sky = document.querySelector<HTMLElement>(".sky")!;
    function update() {
      const value = Math.max(
        0,
        Math.min(
          5,
          (scrollY * 5) /
            Math.max(1, document.documentElement.scrollHeight - innerHeight),
        ),
      );
      const current = Math.round(value);
      setActive(current);
      progress.current = reduced.matches ? current : value;
      updateTitle.current(reduced.matches ? 0 : value);
      sky.style.setProperty(
        "--painting",
        String(paintingOpacity(progress.current)),
      );
      const wide = innerWidth > 760;
      // Only opposite-side titles can share the screen without colliding.
      const shared = wide && value >= 1 && value <= 4;
      panels.forEach((panel, i) => {
        const delta = i - value;
        const side = i === 0 || i === 5 ? 0 : i % 2 ? -1 : 1;
        // Each title sits on a plane facing the moving camera.
        const depth = -delta * (i === 0 ? 20 : delta < 0 ? 56 : 102);
        const turn = wide ? side * delta * 14 : 0;
        const fadeEnd =
          i === 0
            ? 0.43
            : shared
              ? delta < 0
                ? 0.64
                : 0.79
              : delta < 0
                ? 0.42
                : 0.58;
        const offset = side * (wide ? 20 : 0);
        panel.style.setProperty(
          "--light",
          String(reduced.matches ? 0 : Math.max(0, 1 - Math.abs(delta) / 0.14)),
        );
        panel.inert = i !== current;
        panel.style.visibility = Math.abs(delta) > 0.84 ? "hidden" : "visible";
        if (Math.abs(delta) > 0.84) return;
        panel.style.opacity = String(
          reduced.matches
            ? Number(i === current)
            : Math.min(
                1,
                Math.max(
                  0,
                  (fadeEnd - Math.abs(delta)) / (i === 0 ? 0.15 : 0.32),
                ),
              ),
        );
        panel.style.setProperty(
          "--details",
          String(
            reduced.matches
              ? 1
              : Math.min(1, Math.max(0, (0.4 - Math.abs(delta)) / 0.17)),
          ),
        );
        panel.style.transform = reduced.matches
          ? "translateX(" + offset + "vw)"
          : `perspective(100vh) translate3d(${offset}vw, 0, ${depth}vh) rotateY(${turn}deg)`;
      });
      updateHands.current(value - services.length);
      spirit.draw(value, reduced.matches);
    }
    function layout() {
      spirit.measure(panels);
      update();
    }
    function keys(e: KeyboardEvent) {
      if (dialog.current?.open) return;
      if (e.key === "Escape") setMenu(false);
      if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
        e.preventDefault();
        go(
          Math.round(
            scrollY / document.querySelector("section")!.offsetHeight,
          ) + (e.key === "ArrowRight" ? 1 : -1),
        );
      }
    }
    layout();
    document.fonts.ready.then(() => {
      if (spirit.canvas.current) layout();
    });
    window.addEventListener("keydown", keys);
    window.addEventListener("scroll", update);
    window.addEventListener("resize", layout);
    reduced.addEventListener("change", layout);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", layout);
      reduced.removeEventListener("change", layout);
    };
  }, []);
  return (
    <>
      <ParticleNight progress={progress} />
      <header className="fixed flex items-center justify-between">
        <button
          className="brand flex items-center"
          aria-label="Nizam home"
          onClick={() => go(0)}
        >
          <Wordmark />
        </button>
        <nav className="flex items-center">
          <button className={active === 0 ? "here" : ""} onClick={() => go(0)}>
            Home
          </button>
          <button
            className={active > 0 && active < 5 ? "here" : ""}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            Services <ChevronDown size={15} />
          </button>
          <button className={active === 5 ? "here" : ""} onClick={() => go(5)}>
            About
          </button>
        </nav>
        <div className="flex items-center gap-4">
          <button className="talk" onClick={contact}>
            Let’s talk <ArrowUpRight size={18} />
          </button>
          <button
            className="mobile"
            aria-label="Navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {menu && (
        <div className="fixed inset-0 z-20" onClick={() => setMenu(false)}>
          <div className="dropdown">
            {names.map((name, i) => (
              <button
                className={i === 0 || i === 5 ? "mobile" : ""}
                key={name}
                onClick={() => go(i)}
              >
                {name}
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </div>
      )}
      <ParticleHands onProgress={updateHands} />
      <canvas ref={spirit.canvas} className="spirit" aria-hidden />
      <main>
        {ids.map((id, i) => (
          <section key={id} id={id}>
            <article className={`fixed inset-0 flex flex-col justify-center items-center ${i > 0 && i < 5 ? `service-panel ${i % 2 ? "service-left" : "service-right"}` : ""}`}>
              {i === 0 ? (
                <>
                  <HeroWordmark onProgress={updateTitle} />
                  <p className="tag">
                    Creative marketing. <em>Intelligent technology.</em>
                  </p>
                </>
              ) : i === 5 ? (
                <>
                  <small>About Nizam</small>
                  <h2>
                    Let’s <em>talk.</em>
                  </h2>
                  <p className="about">
                    We bring marketers, creators and developers together to help
                    brands reach people, build digital products and automate
                    everyday work with AI.
                  </p>
                  <button className="talk" onClick={contact}>
                    Start a project <ArrowUpRight size={18} />
                  </button>
                </>
              ) : (
                <>
                  <small>Service &nbsp; 0{i} / 04</small>
                  <h2>
                    {names[i].split(" ")[0]}
                    <br />
                    <em>{names[i].split(" ")[1]}</em>
                  </h2>
                  <ul className="constellation">
                    <svg className="constellation-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M14 14 L61 28 L36 48 L75 68 L23 86" />
                    </svg>
                    {services[i - 1].slice(1).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          </section>
        ))}
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="contact"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="p-8 sm:p-12">
          <button
            className="absolute top-5 right-5"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <Emblem />
          <h2 id="contact">
            Let’s <em>talk.</em>
          </h2>
          <p>Tell us about your project.</p>
          <div className="mt-6 flex items-center justify-between gap-4">
            <a href={"mailto:" + email}>
              {email} <ArrowUpRight className="inline" size={18} />
            </a>
            <button
              aria-label={copied ? "Copied" : "Copy email"}
              onClick={async () => {
                await navigator.clipboard.writeText(email);
                setCopied(true);
              }}
            >
              {copied ? <Check /> : <Copy size={18} />}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
