/** @format */
// رسم مكوّن داخل الموقع: بمحتوى الموقع (من ردود MSW الوهمية) وبالتوجيه (روابط)
import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { loadSiteData, SiteDataContext } from "../data/siteData";

export const renderWithSite = async (ui: ReactNode) => {
  const data = await loadSiteData();
  return render(
    <MemoryRouter>
      <SiteDataContext value={data}>{ui}</SiteDataContext>
    </MemoryRouter>,
  );
};
