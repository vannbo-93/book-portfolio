/** @format */
import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { CLIENTS, type Client } from "../data/clients";
import { MONO } from "../hooks/useClock";
import { SITE } from "../layout";

// شريط شعارات العملاء: كل الشعارات بنفس الحجم، تمر من اليمين إلى اليسار بسرعة ثابتة دون توقف.
// القائمة تتكرر خلف نفسها، فلا تظهر نهاية ولا قفزة.
// عند مرور الماوس فوق الشريط: يبطئ تدريجيًا، وحين يبتعد الماوس يعود تدريجيًا إلى سرعته.

interface ClientLogosProps {
  items?: Client[];
  // السرعة بالبكسل في الثانية: أكبر = أسرع
  speed?: number;
}

// عرض كل شعار (الصور 480×192، أي 2.5:1، والهوامش داخلها): لا أقل من 128px ولا أكثر من 224px
const LOGO = "w-[clamp(8rem,13vw,14rem)]";
// المسافة بين الشعارات
const GAP = "gap-4 sm:gap-8";

// السرعة أثناء مرور الماوس، كنسبة من السرعة العادية (0.15 = 15%). 0 = يتوقف تمامًا
const HOVER_SPEED = 0.15;
// سرعة الانتقال بين السرعتين: أكبر = يبطئ ويعود أسرع
const EASE_RATE = 4;

interface LogosProps {
  items: Client[];
  hidden?: boolean;
}

const Logos = ({ items, hidden }: LogosProps) => (
  // pr: نفس المسافة بعد آخر شعار، حتى يكون الفاصل بين النسختين مثل الفاصل بين الشعارات
  <ul
    aria-hidden={hidden}
    className={`flex shrink-0 list-none items-center pr-4 sm:pr-8 ${GAP}`}>
    {items.map((item) => (
      <li key={item.file} className={`${LOGO} shrink-0`}>
        <img
          src={`/logos/${item.file}`}
          width={480}
          height={192}
          alt={hidden ? "" : item.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="block h-auto w-full select-none"
        />
      </li>
    ))}
  </ul>
);

const ClientLogos = ({ items = CLIENTS, speed = 50 }: ClientLogosProps) => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const firstRef = useRef<HTMLDivElement>(null);
  // لا نحرك الشريط وهو خارج الشاشة (توفير للمعالج)
  const inView = useInView(ref, { margin: "200px 0px" });

  const x = useMotionValue(0);
  // عرض نسخة واحدة من القائمة، وعدد النسخ اللازمة لملء الشاشة دائمًا
  const setW = useRef(0);
  const [copies, setCopies] = useState(2);

  // نسبة السرعة الحالية (1 = عادية)، وما نتجه إليه: تتغير تدريجيًا لا دفعة واحدة
  const factor = useRef(1);
  const target = useRef(1);
  // فقط للماوس: على اللمس لا يوجد "مرور"
  const hover = (on: boolean) => (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") target.current = on ? HOVER_SPEED : 1;
  };

  useLayoutEffect(() => {
    const el = firstRef.current;
    if (!el) return;
    const measure = () => {
      setW.current = el.offsetWidth;
      // نسخ كافية حتى لا يظهر فراغ على اليمين حتى في الشاشات العريضة، + نسخة احتياط
      if (setW.current)
        setCopies(Math.max(2, Math.ceil(window.innerWidth / setW.current) + 1));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items]);

  useAnimationFrame((_, delta) => {
    if (reduce || !inView || !setW.current) return;
    const dt = delta / 1000;
    // تقترب النسبة الحالية من الهدف بنعومة (تباطؤ ثم عودة دون قفزة)
    factor.current +=
      (target.current - factor.current) * Math.min(1, dt * EASE_RATE);
    let v = x.get() - speed * factor.current * dt;
    // حين تخرج نسخة كاملة من اليسار، نعيد الشريط بمقدار عرضها: الصورة على الشاشة متطابقة فلا تُرى القفزة
    if (v <= -setW.current) v += setW.current;
    x.set(v);
  });

  if (!items.length) return null;

  return (
    <section
      ref={ref}
      aria-labelledby="clients-heading"
      className="py-12 sm:py-16">
      {/* العنوان في المنتصف فوق الشريط */}
      <h2
        id="clients-heading"
        className={`${SITE} ${MONO} text-center font-medium`}>
        Selected clients
      </h2>

      {reduce ? (
        // لمن فعّل "تقليل الحركة": صف ثابت يُمرَّر باليد
        <div className="mt-8 overflow-x-auto sm:mt-12">
          <Logos items={items} />
        </div>
      ) : (
        <div
          className="mt-8 overflow-hidden sm:mt-12"
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}>
          <motion.div
            className="flex w-max will-change-transform"
            style={{ x }}>
            <div ref={firstRef} className="flex shrink-0">
              <Logos items={items} />
            </div>
            {Array.from({ length: copies - 1 }, (_, i) => (
              <Logos key={i} items={items} hidden />
            ))}
          </motion.div>
        </div>
      )}
    </section>
  );
};

export default ClientLogos;
