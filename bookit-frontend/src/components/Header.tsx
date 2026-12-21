import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';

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

    return (
        <header className="flex items-center justify-center w-full h-16 md:h-[87px] bg-[#F9F9F9] opacity-100 sticky top-0 z-10">
            <div className="w-full h-full pt-2 md:pt-4 px-2 md:px-8 lg:px-16 xl:px-[124px] pb-2 md:pb-4 flex items-center justify-between gap-2 shadow-md">
                <Link
                    to="/"
                    aria-label="BookIt Home"
                    className="flex items-center justify-center w-auto sm:w-[100px] h-10 md:h-[55px] opacity-100 shrink-0 mr-2 sm:mr-5"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 30"
                        fill="none"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="block w-full h-full"
                    >
                        <title>Book-IT Full Logo</title>

                        <g transform="translate(0, 0)">
                            <circle cx="12" cy="12" r="10" fill="#FFC000" stroke="#FFC000" strokeWidth="1" />
                            <rect x="7" y="9" width="10" height="6" rx="1" fill="white" />
                            <line x1="7" y1="11.5" x2="17" y2="11.5" stroke="#FFC000" strokeWidth="0.7" strokeDasharray="2 2" />
                            <polyline points="9 13 11 15 15 10" stroke="#1B4985" strokeWidth="1.8" fill="none" />
                        </g>

                        <text
                            x="12"
                            y="27"
                            fontFamily="Arial, sans-serif"
                            fontSize="4"
                            fontWeight="bold"
                            textAnchor="middle"
                        >
                            <tspan fill="#1B4985">Book</tspan>
                            <tspan fill="#FFC000">-IT</tspan>
                        </text>
                    </svg>
                </Link>

                <div className="flex items-center gap-2 md:gap-4">
                    <div
                        className="flex items-center w-auto md:w-[443px] h-[42px] opacity-100 gap-1 md:gap-4"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSearchSubmit();
                        }}
                    >
                        <div className="relative w-full max-w-[340px] md:w-[340px] h-[42px] bg-[#EDEDED] rounded-sm opacity-100 flex items-center">
                            <input
                                type="text"
                                aria-label="Search experiences"
                                placeholder="Search experiences"
                                value={searchTerm}
                                onChange={handleSearchChange}
                                className="w-full h-full pt-3 pr-9 pb-3 pl-4 bg-transparent border-none text-gray-800 focus:outline-none placeholder:font-inter placeholder:font-normal placeholder:text-[14px] placeholder:leading-[18px] placeholder:text-[#727272]"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={handleClearSearch}
                                    className="absolute right-2.5 text-[#727272] hover:text-[#161616] cursor-pointer"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            aria-label="Search"
                            onClick={handleSearchSubmit}
                            className="flex items-center justify-center w-[42px] h-[42px] md:w-[87px] md:h-[42px] bg-[#FFD643] rounded-lg opacity-100 font-inter font-semibold text-sm text-gray-800 transition duration-150 hover:bg-[#FFC000] shrink-0 cursor-pointer"
                        >
                            <span className="pt-3 pr-5 pb-3 pl-5 hidden md:inline">
                                Search
                            </span>
                            <Search className="h-5 w-5 md:hidden" />
                        </button>
                    </div>

                    <Link
                        to="/bookings"
                        className="text-xs sm:text-sm font-medium text-[#161616] px-2.5 py-2 rounded-md bg-[#EDEDED] hover:bg-[#E0E0E0] transition shrink-0"
                    >
                        My Bookings
                    </Link>
                </div>
            </div>
        </header>
    );
};

export default Header;
