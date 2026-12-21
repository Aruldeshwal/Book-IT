import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarCheck, Search, X } from 'lucide-react';

const SEARCH_DEBOUNCE_MS = 500;

const Header: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const urlSearch = location.pathname === '/' ? (searchParams.get('search') || '') : '';

    const [searchTerm, setSearchTerm] = useState(urlSearch);
    const debounceRef = useRef<number | null>(null);

    useEffect(() => {
        setSearchTerm(urlSearch);
    }, [urlSearch]);

    useEffect(() => {
        return () => {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const navigateToSearch = (value: string) => {
        const trimmed = value.trim();
        const nextParams = new URLSearchParams(location.pathname === '/' ? searchParams : undefined);
        nextParams.delete('page');
        if (trimmed.length > 0) {
            nextParams.set('search', trimmed);
        } else {
            nextParams.delete('search');
        }
        const queryString = nextParams.toString();
        navigate(queryString ? `/?${queryString}` : '/');
    };

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const nextValue = e.target.value;
        setSearchTerm(nextValue);

        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
        }

        debounceRef.current = window.setTimeout(() => {
            navigateToSearch(nextValue);
        }, SEARCH_DEBOUNCE_MS);
    };

    const handleSearchSubmit = () => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        navigateToSearch(searchTerm);
    };

    const handleClearSearch = () => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        setSearchTerm('');
        navigateToSearch('');
    };

    const isBookingsPage = location.pathname === '/bookings';

    return (
        <header className="sticky top-0 z-20 w-full bg-white/95 backdrop-blur-md border-b border-amber-200/70 shadow-[0_2px_12px_rgba(24,24,27,0.04)]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                {/* Top row on mobile: Brand Logo + My Bookings */}
                <div className="flex items-center justify-between gap-3">
                    <Link
                        to="/"
                        aria-label="BookIt Home"
                        className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg pr-1"
                    >
                        <div className="w-9 h-9 rounded-xl bg-[#FFD643] flex items-center justify-center shadow-xs group-hover:bg-[#F5C316] transition-colors">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="w-5 h-5"
                            >
                                <rect x="4" y="6" width="16" height="12" rx="2" fill="white" />
                                <line x1="4" y1="10" x2="20" y2="10" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="2 2" />
                                <polyline points="8.5 14.5 11 16.5 15.5 12" stroke="#18181B" strokeWidth="2" fill="none" />
                            </svg>
                        </div>
                        <div className="flex flex-col leading-none">
                            <span className="font-[var(--font-display)] text-lg font-extrabold tracking-tight text-[#18181B]">
                                Book<span className="text-amber-500">It</span>
                            </span>
                            <span className="text-[10px] font-medium text-stone-500 tracking-wide uppercase">
                                Experiences
                            </span>
                        </div>
                    </Link>

                    <Link
                        to="/bookings"
                        className={`md:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                            isBookingsPage
                                ? 'bg-[#FEF7DC] border-amber-300 text-[#18181B]'
                                : 'bg-white border-stone-200 text-[#18181B] hover:border-amber-300 hover:bg-amber-50/60'
                        }`}
                    >
                        <CalendarCheck className="w-4 h-4 text-amber-600" />
                        <span>My Bookings</span>
                    </Link>
                </div>

                {/* Search bar + Desktop My Bookings */}
                <div className="flex items-center gap-3 w-full md:w-auto md:flex-1 md:max-w-xl md:justify-end">
                    <div
                        className="flex items-center gap-2 w-full"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSearchSubmit();
                        }}
                    >
                        <div className="relative flex-1 flex items-center min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl focus-within:bg-white focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-200/70 transition-all">
                            <Search className="w-4 h-4 text-stone-400 ml-3.5 shrink-0 pointer-events-none" />
                            <input
                                type="text"
                                aria-label="Search experiences"
                                placeholder="Search adventures, treks, cities..."
                                value={searchTerm}
                                onChange={handleSearchChange}
                                className="w-full h-[42px] px-2.5 pr-9 bg-transparent border-none text-sm text-[#18181B] placeholder:text-stone-400 focus:outline-none"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={handleClearSearch}
                                    className="absolute right-2 w-7 h-7 rounded-full flex items-center justify-center text-stone-400 hover:text-[#18181B] hover:bg-stone-200/60 transition-colors cursor-pointer"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            aria-label="Search"
                            onClick={handleSearchSubmit}
                            className="inline-flex items-center justify-center min-h-[44px] px-4 sm:px-5 bg-[#FFD643] hover:bg-[#F5C316] active:scale-[0.99] rounded-xl font-semibold text-sm text-[#18181B] shadow-xs transition-all shrink-0 cursor-pointer"
                        >
                            <span className="hidden sm:inline">Search</span>
                            <Search className="h-4 w-4 sm:hidden" />
                        </button>
                    </div>

                    <Link
                        to="/bookings"
                        className={`hidden md:inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold border transition-colors shrink-0 ${
                            isBookingsPage
                                ? 'bg-[#FEF7DC] border-amber-300 text-[#18181B]'
                                : 'bg-white border-stone-200 text-[#18181B] hover:border-amber-300 hover:bg-amber-50/60'
                        }`}
                    >
                        <CalendarCheck className="w-4 h-4 text-amber-600" />
                        <span>My Bookings</span>
                    </Link>
                </div>
            </div>
        </header>
    );
};

export default Header;
