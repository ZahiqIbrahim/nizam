import ParticleHands from "@/components/ui/ParticleHands";
import NavGlass from "@/components/ui/NavGlass";
import TalkRim from "@/components/ui/TalkRim";
import DropdownOrbs from "@/components/ui/DropdownOrbs";
import { spiritPosition, useSpirit } from "@/components/ui/useSpirit";
import HeroWordmark from "@/components/ui/HeroWordmark";
import ProjectInquiry from "@/components/ui/ProjectInquiry";
import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef, type CSSProperties } from "react";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import ParticleNight, { paintingOpacity } from "@/components/ui/ParticleNight";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

import { deckIndex, deckWheel, swipeDirection } from "./deck-input";
import { services } from "./services";

function ServiceDeck({ index }: { index: number }) {
  const { title, items } = services[index];
  const count = items.length;
  const [center, setCenter] = useState(Math.floor((count - 1) / 2));
  const deck = useRef<HTMLDivElement>(null);
  const touchY = useRef(0);
  function step(direction: number) {
    setCenter((current) => deckIndex(current, count, direction));
  }
  useEffect(() => {
    const el = deck.current!;
    const wheel = deckWheel(step);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [count]);
  const cards = (
    <ul aria-label={title}>
      {items.map((name, i) => {
        const slot = i - center;
        return (
          <li
            key={name}
            inert={Math.abs(slot) > 2}
            data-slot={slot}
            style={{
              transform: `translateY(${slot * 80}%)`,
              zIndex: count - Math.abs(slot),
            }}
          >
            <button
              type="button"
              aria-pressed={slot === 0}
              onClick={() => step(slot || 1)}
            >
              <strong className={name.length > 26 ? "long-title" : undefined}>
                {name}
              </strong>
              <span className="card-index" aria-hidden>
                0{i + 1}
              </span>
              <span className="card-rules" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div
      ref={deck}
      className="service-deck"
      onTouchStart={(e) => {
        touchY.current = e.touches[0].clientY;
      }}
      onTouchEnd={(e) => {
        const dy = touchY.current - e.changedTouches[0].clientY;
        const direction = swipeDirection(dy);
        if (direction) step(direction);
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        step(e.key === "ArrowDown" ? 1 : -1);
        requestAnimationFrame(() =>
          deck.current
            ?.querySelector<HTMLButtonElement>('[data-slot="0"] button')
            ?.focus({ preventScroll: true }),
        );
      }}
    >
      <div className="deck-window">
        {cards}
        <div className="deck-blur" aria-hidden inert>
          {cards}
        </div>
      </div>
    </div>
  );
}
const contactEmail = import.meta.env.VITE_CONTACT_EMAIL?.trim();

function SocialLinks() {
  const links = [
    {
      label: "Instagram",
      href: import.meta.env.VITE_INSTAGRAM_URL?.trim(),
      icon: (
        <>
          <defs>
            <linearGradient id="about-instagram-gradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop stopColor="#feda75" />
              <stop offset=".32" stopColor="#fa7e1e" />
              <stop offset=".58" stopColor="#d62976" />
              <stop offset=".82" stopColor="#962fbf" />
              <stop offset="1" stopColor="#4f5bd5" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#about-instagram-gradient)" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.3" cy="6.8" r="0.95" fill="#d62976" stroke="none" />
          </g>
        </>
      ),
    },
    {
      label: "Facebook",
      href: import.meta.env.VITE_FACEBOOK_URL?.trim(),
      icon: (
        <path fill="#1877f2" d="M14.1 22v-8.9h3l.45-3.47H14.1V7.42c0-1 .28-1.69 1.73-1.69h1.85v-3.1a24.8 24.8 0 0 0-2.7-.13c-2.68 0-4.51 1.64-4.51 4.65v2.48H7.44v3.47h3.03V22z" />
      ),
    },
    {
      label: "Email",
      href: contactEmail ? "mailto:" + contactEmail : undefined,
      icon: (
        <>
          <path fill="#4285f4" d="M3 19.5h3.5V9L2 5.5v13a1 1 0 0 0 1 1z" />
          <path fill="#34a853" d="M17.5 19.5H21a1 1 0 0 0 1-1v-13L17.5 9z" />
          <path fill="#ea4335" d="m6.5 5 5.5 4.1L17.5 5v5L12 14.1 6.5 10z" />
          <path fill="#c5221f" d="M2 5.5c0-1.7 2-2.7 3.4-1.7l1.1.8v5L2 6.25z" />
          <path fill="#fbbc04" d="M22 5.5c0-1.7-2-2.7-3.4-1.7l-1.1.8v5L22 6.25z" />
        </>
      ),
    },
  ];
  return (
    <div className="about-socials" role="group" aria-label="Connect with Nizam">
      {links.map(({ label, href, icon }) => {
        const logo = <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>;
        return href ? (
          <a key={label} href={href} aria-label={label} title={label}>{logo}</a>
        ) : (
          <span key={label} role="img" aria-label={label + " (link unavailable)"}>{logo}</span>
        );
      })}
    </div>
  );
}
const names = ["Home", ...services.map((s) => s.title), "About"];
const ids = names.map((n) => n.toLowerCase().replaceAll(" ", "-"));
function Wordmark() {
  return (
    <span className="word" aria-label="nizam">
      n<span>ı</span>z
      <b style={{ marginLeft: ".028em", fontWeight: "inherit" }}>a</b>m
    </span>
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
  const portfolio = import.meta.env.BASE_URL + "portfolio/";
  function openPortfolio(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    history.replaceState({ ...history.state, portfolioReturnY: scrollY }, "");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    const destination = event.currentTarget.href;
    const root = document.getElementById("root")!;
    if (root.inert) return;
    setMenu(false);
    // Keep the scroll range intact while zooming the fixed scene as one layer.
    document.body.style.height = document.body.scrollHeight + "px";
    document.body.classList.add("portfolio-exit");
    root.inert = true;
    const zoom = root
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === "portfolio-zoom",
      );
    function navigate() {
      // Keep a solid cover through pagehide, including slow navigations.
      document.body.classList.add("portfolio-covered");
      location.assign(destination);
    }
    if (zoom) zoom.onfinish = navigate;
    else navigate();
  }
  function contact() {
    setMenu(false);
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
    // A history traversal can restore scroll before React mounts the sections.
    function restoreSection() {
      const body = document.body;
      const root = document.getElementById("root")!;
      if (!body.matches(".portfolio-exit, .portfolio-pending") &&
          typeof history.state?.portfolioReturnY !== "number") return;

      function resetScene() {
        root.inert = false;
        body.classList.remove("portfolio-exit", "portfolio-covered", "portfolio-return");
        body.style.height = "";
      }
      resetScene();
      body.classList.remove("portfolio-pending");
      body.style.background = "#0c051c";
      if (typeof history.state?.portfolioReturnY === "number") {
        const { portfolioReturnY, ...state } = history.state;
        history.replaceState(state, "");
        window.scrollTo(0, portfolioReturnY);
      }
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      body.style.height = body.scrollHeight + "px";
      root.inert = true;
      body.classList.add("portfolio-return");
      const zoom = root.getAnimations().find(
        (animation) => animation instanceof CSSAnimation && animation.animationName === "portfolio-zoom",
      );
      if (zoom) zoom.finished.then(resetScene, resetScene);
      else resetScene();
    }
    restoreSection();
    window.addEventListener("pageshow", restoreSection);
    const panels = Array.from(
      document.querySelectorAll<HTMLElement>("article"),
    );
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sky = document.querySelector<HTMLElement>(".sky")!;
    let sectionHeight = 1;
    let frame = 0;
    let activeIndex = -1;
    const hidden = new Set<HTMLElement>();
    const decks = panels.map(
      (panel) => panel.nextElementSibling as HTMLElement | null,
    );
    let prepared = -1;
    function prepareLayers(current: number) {
      if (current === prepared) return;
      prepared = current;
      // Prepare the next zoom before it enters view, including on first load.
      // Release distant layers to bound texture memory on phones.
      panels.forEach((panel, i) => {
        if (!panel.nextElementSibling) return;
        panel.nextElementSibling.classList.toggle(
          "prepared",
          current >= 0 && Math.abs(i - current) <= 1,
        );
      });
    }
    function update() {
      frame = 0;
      const value = Math.max(
        0,
        Math.min(panels.length - 1, scrollY / sectionHeight),
      );
      const current = Math.round(value);
      prepareLayers(reduced.matches ? -1 : current);
      const lightPosition = spiritPosition(value);
      if (activeIndex !== current) {
        activeIndex = current;
        setActive(current);
      }
      progress.current = reduced.matches ? current : value;
      updateTitle.current(reduced.matches ? 0 : value);
      sky.style.setProperty(
        "--painting",
        String(paintingOpacity(progress.current)),
      );
      const wide = innerWidth > 760;
      panels.forEach((panel, i) => {
        const delta = i - value;
        const deck = decks[i];
        if (Math.abs(delta) > 0.84) {
          if (hidden.has(panel)) return;
          hidden.add(panel);
          panel.style.visibility = "hidden";
          panel.inert = true;
          if (deck) {
            deck.style.opacity = "0";
            deck.inert = true;
          }
          return;
        }
        hidden.delete(panel);
        panel.style.visibility = "visible";
        const side = i === 0 || i === 5 ? 0 : i % 2 ? -1 : 1;
        // Each title sits on a plane facing the moving camera.
        const depth = -delta * (i === 0 ? 20 : delta < 0 ? 56 : 102);
        const turn = wide ? side * delta * 14 : 0;
        const fadeEnd = i === 0 ? 0.43 : delta < 0 ? 0.52 : 0.63;
        const offset = side * (wide ? 20 : 0);
        panel.style.setProperty(
          "--light",
          String(
            reduced.matches
              ? 0
              : Math.max(0, 1 - Math.abs(i - lightPosition) / 0.14),
          ),
        );
        panel.inert = i !== current;
        const fade = Math.max(
          0,
          Math.min(1, (fadeEnd - Math.abs(delta)) / (i === 0 ? 0.15 : 0.42)),
        );
        const opacity = reduced.matches
          ? Number(i === current)
          : fade * fade * (3 - 2 * fade);
        if (deck) {
          // Project both halves of the section from the same vanishing point.
          const scale = reduced.matches || !opacity ? 1 : 100 / (100 - depth);
          deck.style.setProperty("--zoom", String(scale));
          deck.style.opacity = String(opacity);
          deck.inert = opacity < 0.9;
        }
        panel.style.opacity = String(opacity);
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
    function scroll() {
      // Publish the camera position before the particle animation frame runs.
      if (!reduced.matches)
        progress.current = Math.max(
          0,
          Math.min(panels.length - 1, scrollY / sectionHeight),
        );
      if (!frame) frame = requestAnimationFrame(update);
    }
    function layout() {
      cancelAnimationFrame(frame);
      sectionHeight = Math.max(1, panels[0].offsetHeight);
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
    const observer = new ResizeObserver(layout);
    observer.observe(panels[0]);
    document.fonts.ready.then(() => {
      if (spirit.canvas.current) layout();
    });
    window.addEventListener("keydown", keys);
    window.addEventListener("scroll", scroll, { passive: true });
    reduced.addEventListener("change", layout);
    return () => {
      window.removeEventListener("pageshow", restoreSection);
      window.removeEventListener("keydown", keys);
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", layout);
    };
  }, []);
  return (
    <>
      <ParticleNight progress={progress} />
      <header className="fixed flex items-center justify-between">
        <NavGlass />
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
          <a href={portfolio} onClick={openPortfolio}>
            Portfolio
          </a>
          <button className={active === 5 ? "here" : ""} onClick={() => go(5)}>
            About
          </button>
        </nav>
        <div className="nav-actions flex items-center">
          <button className="talk" onClick={contact}>
            <NavGlass bubble={6} />
            <TalkRim />
            Let’s talk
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
            <NavGlass dropdown />
            <DropdownOrbs />
            {names.slice(0, -1).map((name, i) => (
              <button
                className={i === 0 ? "mobile" : ""}
                style={
                  { "--lens": `url("#bubble-glass-${i}")` } as CSSProperties
                }
                key={name}
                onClick={() => go(i)}
              >
                <NavGlass bubble={i} />
                {name}
              </button>
            ))}
            <a
              className="mobile"
              href={portfolio}
              onClick={openPortfolio}
              style={{ "--lens": 'url("#bubble-glass-7")' } as CSSProperties}
            >
              <NavGlass bubble={7} />
              Portfolio
            </a>
            <button
              className="mobile"
              onClick={() => go(5)}
              style={{ "--lens": 'url("#bubble-glass-5")' } as CSSProperties}
            >
              <NavGlass bubble={5} />
              About
            </button>
          </div>
        </div>
      )}
      <ParticleHands onProgress={updateHands} />
      <canvas ref={spirit.canvas} className="spirit" aria-hidden />
      <main>
        {ids.map((id, i) => (
          <section key={id} id={id}>
            <article
              className={`fixed inset-0 flex flex-col justify-center items-center ${i > 0 && i < 5 ? `service-panel ${i % 2 ? "service-left" : "service-right"}` : ""}`}
            >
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
                  <SocialLinks />
                </>
              ) : (
                <>
                  <h2>
                    {names[i].split(" ")[0]}
                    <br />
                    <em>{names[i].split(" ")[1]}</em>
                  </h2>
                  <a
                    className="projects"
                    style={
                      {
                        "--lens": `url("#bubble-glass-${7 + i}")`,
                      } as CSSProperties
                    }
                    href={`${portfolio}?service=${ids[i]}`}
                    onClick={openPortfolio}
                    aria-label="Projects"
                  >
                    <NavGlass bubble={7 + i} />
                    <span className="project-grid" aria-hidden>
                      {Array.from({ length: 49 }, (_, index) => {
                        const x = (index % 7) - 3;
                        const y = Math.floor(index / 7) - 3;
                        return (
                          <span
                            key={index}
                            style={{
                              animationDelay: `${Math.hypot(x, y) * 0.19}s`,
                            }}
                          />
                        );
                      })}
                    </span>
                    <span aria-hidden>
                      {Array.from("Projects", (letter, index) => (
                        <span
                          key={index}
                          style={{ animationDelay: `${index * 0.115}s` }}
                        >
                          {letter}
                        </span>
                      ))}
                    </span>
                  </a>
                </>
              )}
            </article>
            {i > 0 && i <= services.length && <ServiceDeck index={i - 1} />}
          </section>
        ))}
      </main>
      <dialog
        ref={dialog}
        className="contact-dialog"
        aria-labelledby="contact"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="contact-panel">
          <button
            className="contact-close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
          <h2 id="contact">
            Let’s <em>talk.</em>
          </h2>
          <ProjectInquiry email={contactEmail} />
        </div>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
