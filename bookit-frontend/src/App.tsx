import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import DetailsPage from './pages/DetailsPage';
import CheckoutPage from './pages/CheckoutPage';
import ResultPage from './pages/ResultPage';
import BookingsPage from './pages/BookingsPage';
import Header from './components/Header';

function App() {
    return (
        <Router>
            <div className="min-h-screen flex flex-col bg-[#FFFDF8] text-[#18181B] font-sans">
                <Header />

                <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/experience/:id" element={<DetailsPage />} />
                        <Route path="/checkout" element={<CheckoutPage />} />
                        <Route path="/result/:bookingId" element={<ResultPage />} />
                        <Route path="/result" element={<ResultPage />} />
                        <Route path="/bookings" element={<BookingsPage />} />
                    </Routes>
                </main>

                <footer className="border-t border-amber-200/70 bg-white">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
                        <div className="flex items-center gap-2">
                            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FFD643]" />
                            <span className="font-semibold text-[#18181B]">BookIt</span>
                            <span>· Curated Experiences &amp; Instant Slots</span>
                        </div>
                        <span>All slot timings in IST (GMT +5:30)</span>
                    </div>
                </footer>
            </div>
        </Router>
    );
}

export default App;
