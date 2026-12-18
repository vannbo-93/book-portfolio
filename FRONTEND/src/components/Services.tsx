/** @format */
import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MONO } from "../hooks/useClock";
import type { Service } from "../data/services";
import { useSiteData } from "../data/siteData";

// قسم الخدمات (نصوص فقط):
//   يسار: كلمة SERVICES، وتحتها عنوان كبير
//   يمين: قائمة الخدمات، كل خدمة سطر باسمها و+ في أقصى اليمين.
//         الضغط على السطر يفتح وصفها تحته (والعلامة تصير −)، ويُغلق ما كان مفتوحًا.
//         الأولى مفتوحة من البداية.
// الأسماء والأوصاف من لوحة التحكم (Services). صور الخدمة ووسمها لا يظهران هنا.

const HEADING = "What I can help you with";

const EASE = [0.22, 1, 0.36, 1] as const;

const ServiceItem = ({
  service,
  open,
  onToggle,
}: {
  service: Service;
  open: boolean;
  onToggle: () => void;
}) => {
  const reduce = useReducedMotion();
  const panelId = useId();

  return (
    <li className="border-b border-black">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black">
          <span className="font-sans text-[clamp(1.5rem,2vw,1.875rem)] font-medium leading-tight tracking-[-0.04em]">
            {service.title}
          </span>
          {/* + يصير − : الخط العمودي يختفي بالدوران */}
          <span aria-hidden="true" className="relative size-4 shrink-0">
            <span className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-current" />
            <span
              className={`absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-current transition-transform duration-300 motion-reduce:transition-none ${
                open ? "rotate-90 scale-y-0" : ""
              }`}
            />
          </span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="panel"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden">
            <p className="max-w-xl pb-6 font-sans text-lg leading-snug tracking-[-0.01em] text-black/60">
              {service.description}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
};

const Services = () => {
  const { services } = useSiteData();
  // رقم الخدمة المفتوحة (null = كلها مغلقة). الأولى مفتوحة من البداية
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  if (!services.length) return null;

  return (
    <section className="grid gap-10 py-12 sm:py-16 lg:grid-cols-2 lg:gap-6">
      <div>
        <p className={`${MONO} font-medium`}>Services</p>
        <h2 className="mt-10 max-w-[12ch] font-sans text-[clamp(2.5rem,4.5vw,4.5rem)] font-medium uppercase leading-[0.9] tracking-[-0.06em] sm:mt-14">
          {HEADING}
        </h2>
      </div>

      {/* normal-case: الصفحة كلها بحروف كبيرة، والأسماء والأوصاف هنا بحروف عادية كما كُتبت */}
      <ul className="list-none border-t border-black normal-case tracking-normal">
        {services.map((s, i) => (
          <ServiceItem
            key={`${s.title}-${i}`}
            service={s}
            open={openIndex === i}
            onToggle={() => setOpenIndex((cur) => (cur === i ? null : i))}
          />
        ))}
      </ul>
    </section>
  );
};

export default Services;
