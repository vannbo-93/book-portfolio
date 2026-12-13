/** @format */
import Contact from "../components/Contact";

// صفحة التواصل (/contact): نفس قسم التواصل في الصفحة الرئيسية.
// أي تعديل في Contact.tsx يظهر هنا وفي الرئيسية معًا.
const ContactPage = () => (
  // pt: مسافة إضافية تحت الناف بار، لأن النموذج هنا أول ما في الصفحة
  <main className="pt-12 font-mono text-xs uppercase tracking-wide sm:pt-16">
    <Contact />
  </main>
);

export default ContactPage;
