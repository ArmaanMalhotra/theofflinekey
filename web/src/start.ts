import "./style.css";
import { loadLanguage } from "./platform/language";

// The words come first: the app reads its saved data, and names its first profiles, as soon as it loads.
void loadLanguage().then(() => import("./main"));
