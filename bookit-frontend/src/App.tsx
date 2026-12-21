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
            <div className="min-h-screen bg-[#F9F9F9] font-sans">
                <Header />

                <main className="mx-auto" style={{ maxWidth: '1440px', minHeight: 'calc(100vh - 87px)' }}>
                    <div className="py-6 px-4 sm:px-12 xl:px-32 2xl:px-48">
                        <Routes>
                            <Route path="/" element={<HomePage />} />
                            <Route path="/experience/:id" element={<DetailsPage />} />
                            <Route path="/checkout" element={<CheckoutPage />} />
                            <Route path="/result/:bookingId" element={<ResultPage />} />
                            <Route path="/result" element={<ResultPage />} />
                            <Route path="/bookings" element={<BookingsPage />} />
                        </Routes>
                    </div>
                </main>
            </div>
        </Router>
    );
}

export default App;
