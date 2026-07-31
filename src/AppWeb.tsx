import { BrowserRouter } from "react-router-dom";
import { AppInner } from "./App";

const AppWeb = () => (
  <div className="min-h-screen bg-background">
    <BrowserRouter basename="/web.html">
      <AppInner />
    </BrowserRouter>
  </div>
);

export default AppWeb;
