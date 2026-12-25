import React, { Suspense } from "react";
import { Outlet } from "react-router-dom";
import Header from "../headers/Header";
import Footer from "../footers/Footer";
import FooterBrandCarousel from "../footers/FooterBrandCarousel";
import PageLoader from "../common/PageLoader";

const MainLayout = ({ children }) => {
  return (
    <div className="app-wrapper tw:flex! tw:flex-col! tw:min-h-screen!">
      <Header />
      <main className="tw:grow! tw:relative!">
        <Suspense fallback={<PageLoader />}>
          {children || <Outlet />}
        </Suspense>
      </main>
      <FooterBrandCarousel />
      <Footer />
    </div>
  );
};
export default MainLayout;
