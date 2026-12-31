import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { PageLoading } from "./shell/PageLoading";
import { Shell } from "./shell/Shell";
import { Toasts } from "./ui/Toasts";

// Each page is its own file, so that a visitor only downloads what they open
const Landing = lazy(() => import("./landing/Landing"));
const Auth = lazy(() => import("./pages/Auth"));
const Saved = lazy(() => import("./pages/Saved"));
const Ask = lazy(() => import("./pages/Ask"));
const Settings = lazy(() => import("./pages/Settings"));
const SharedBrain = lazy(() => import("./pages/SharedBrain"));
const Privacy = lazy(() => import("./pages/Privacy"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Pages inside the shell, and signin with signup, change without the whole screen moving
const groupOf = (path: string) =>
    /^\/(dashboard|ask|settings)/.test(path) ? "app" : /^\/sign(in|up)/.test(path) ? "auth" : path;

function Pages() {
    const location = useLocation();
    useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [location.pathname]);

    return <AnimatePresence mode="wait" initial={false}>
        <motion.div key={groupOf(location.pathname)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <Suspense fallback={<PageLoading/>}>
                <Routes location={location}>
                    <Route path="/" element={<Landing/>}/>
                    <Route path="/signin" element={<Auth mode="signin"/>}/>
                    <Route path="/signup" element={<Auth mode="signup"/>}/>
                    <Route element={<Shell/>}>
                        <Route path="/dashboard" element={<Saved/>}/>
                        <Route path="/ask" element={<Ask/>}/>
                        <Route path="/settings" element={<Settings/>}/>
                    </Route>
                    <Route path="/share/:shareid" element={<SharedBrain/>}/>
                    <Route path="/privacy" element={<Privacy/>}/>
                    <Route path="*" element={<NotFound/>}/>
                </Routes>
            </Suspense>
        </motion.div>
    </AnimatePresence>;
}

const App = () => <MotionConfig reducedMotion="user">
    <Toasts>
        <BrowserRouter><Pages/></BrowserRouter>
    </Toasts>
</MotionConfig>

export default App
