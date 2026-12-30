/** @format */
import type { MouseEvent } from "react";
import { Link } from "react-router";
import { scrollToElement } from "../lib/scroll";
import {
  ABOUT_APPROACH,
  ABOUT_HERO,
  ABOUT_PROCESS,
  ABOUT_WORK,
} from "../data/about";
import "../about.css";

// صفحة ABOUT (/about): من هو المصمم، طريقته (مثال Rutter Journal)، أعمال مختارة، وكيف يبدأ العمل معه.
// التصميم منقول كما هو من About-Ussain.html (التنسيقات في about.css، والنصوص والصور في data/about.ts).

// روابط داخل الصفحة: تمرير ناعم (Lenis) بدل القفز
const scrollTo = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
  e.preventDefault();
  scrollToElement(document.getElementById(id));
};

const Sep = () => <>&nbsp; / &nbsp;</>;

const About = () => {
  const hero = ABOUT_HERO;
  const approach = ABOUT_APPROACH;
  const work = ABOUT_WORK;
  const process = ABOUT_PROCESS;

  return (
    <main className="about">
      {/* 01: الصورة والتعريف. data-nav="dark": نصوص الناف بار فاتحة فوق هذا القسم */}
      <section className="hero" data-nav="dark">
        <div className="photo">
          <img
            src={hero.photo.src}
            alt={hero.photo.alt}
            width={hero.photo.width}
            height={hero.photo.height}
            fetchPriority="high"
          />
        </div>
        <div className="bio">
          <div className="small">
            {hero.eyebrow[0]}
            <Sep />
            {hero.eyebrow[1]}
          </div>
          <h1>{hero.title}</h1>
          <p>{hero.text}</p>
          <a className="link" href="#work" onClick={scrollTo("work")}>
            {hero.workLink}
          </a>
        </div>
        <a
          className="link down"
          href="#approach"
          onClick={scrollTo("approach")}>
          {hero.scrollLink}
        </a>
      </section>

      {/* 02: الطريقة */}
      <section id="approach" className="scroll-mt-16">
        <div className="row">
          <span>{approach.label}</span>
          <span>
            {approach.project[0]}
            <Sep />
            {approach.project[1]}
          </span>
        </div>
        <div className="overview">
          <h2>
            {approach.title[0]}
            <br />
            {approach.title[1]}
          </h2>
          <div>
            {approach.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
        <figure>
          <Link to={approach.href}>
            <div className="case">
              <div className="panel cover">
                <img
                  src={approach.cover.src}
                  alt={approach.cover.alt}
                  width={approach.cover.width}
                  height={approach.cover.height}
                  loading="lazy"
                />
              </div>
              <div className="panel paper">
                <div className="sheet">
                  <img
                    src={approach.spread.src}
                    alt={approach.spread.alt}
                    width={approach.spread.width}
                    height={approach.spread.height}
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
            <figcaption>
              <span>
                {approach.caption[0]}
                <Sep />
                {approach.caption[1]}
              </span>
              <span>{approach.linkLabel}</span>
            </figcaption>
          </Link>
        </figure>
      </section>

      {/* 03: أعمال مختارة */}
      <section id="work" className="works scroll-mt-16">
        <div className="row">
          <span>{work.label}</span>
          <Link className="link" to="/work">
            {work.allLabel}
          </Link>
        </div>
        <div className="grid">
          {work.items.map((item) => (
            <figure key={item.href}>
              <Link to={item.href}>
                <div className="panel" style={{ background: item.bg }}>
                  <img
                    src={item.src}
                    alt={item.alt}
                    width={item.width}
                    height={item.height}
                    loading="lazy"
                  />
                </div>
                <figcaption>
                  <span>{item.title} ↗</span>
                  <span>{item.type}</span>
                </figcaption>
              </Link>
            </figure>
          ))}
        </div>
      </section>

      {/* 04: العمل معي */}
      <section className="process">
        <div className="overview">
          <div>
            <div className="small">{process.label}</div>
            <h2>
              {process.title[0]}
              <br />
              {process.title[1]}
            </h2>
          </div>
          <div>
            {process.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <Link className="link" to={process.href}>
              {process.linkLabel}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};

export default About;
