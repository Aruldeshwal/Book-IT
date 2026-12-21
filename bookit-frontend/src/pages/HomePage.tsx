import React, { useState, useEffect } from 'react';
import { fetchExperiencesPaginated } from '../api/apiService';
import type { Experience, ExperienceSortOption } from '../api/apiService';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, Compass, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import ImageWithFallback from '../components/ImageWithFallback';
import { formatCurrency } from '../utils/formatters';

const PAGE_LIMIT = 8;

const HomePage: React.FC = () => {
    const [experiences, setExperiences] = useState<Experience[]>([]);
    const [locations, setLocations] = useState<string[]>([]);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchParams, setSearchParams] = useSearchParams();

    const searchTermFromURL = searchParams.get('search') || '';
    const locationFromURL = searchParams.get('location') || 'all';
    const rawSort = searchParams.get('sort') || 'default';
    const sortFromURL: ExperienceSortOption =
        rawSort === 'price_asc' || rawSort === 'price_desc' ? rawSort : 'default';
    const pageFromURL = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

    useEffect(() => {
        let cancelled = false;

        const loadExperiences = async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await fetchExperiencesPaginated({
                    search: searchTermFromURL,
                    location: locationFromURL,
                    sort: sortFromURL,
                    page: pageFromURL,
                    limit: PAGE_LIMIT,
                });
                if (!cancelled) {
                    setExperiences(data.items);
                    setTotal(data.total);
                    setTotalPages(data.totalPages);
                    setLocations(data.locations);
                }
            } catch (err) {
                console.error('Failed to fetch experiences:', err);
                if (!cancelled) {
                    setError('Failed to fetch experiences. Please try again shortly.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadExperiences();

        return () => {
            cancelled = true;
        };
    }, [searchTermFromURL, locationFromURL, sortFromURL, pageFromURL]);

    const updateFilterParam = (key: string, value: string) => {
        const next = new URLSearchParams(searchParams);
        if (!value || value === 'all' || value === 'default') {
            next.delete(key);
        } else {
            next.set(key, value);
        }
        if (key !== 'page') {
            next.delete('page');
        }
        setSearchParams(next);
    };

    const clearAllFilters = () => {
        setSearchParams(new URLSearchParams());
    };

    if (error) {
        return (
            <div className="bg-white border border-red-200 rounded-2xl p-8 text-center space-y-4 max-w-lg mx-auto my-8 shadow-sm">
                <p className="text-red-600 font-medium text-base">{error}</p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="min-h-[44px] px-5 rounded-xl bg-[#FFD643] hover:bg-[#F5C316] font-semibold text-sm text-[#18181B] transition cursor-pointer"
                >
                    Retry
                </button>
            </div>
        );
    }

    const hasActiveFilters = Boolean(searchTermFromURL || locationFromURL !== 'all' || sortFromURL !== 'default');

    return (
        <div className="space-y-6 sm:space-y-8">
            {/* Warm White & Yellow Discovery Banner */}
            {!searchTermFromURL && (
                <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FEF7DC] via-white to-[#FFFBEB] border border-amber-200/80 p-5 sm:p-8 shadow-xs">
                    <div className="max-w-2xl space-y-3">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-amber-200 text-xs font-semibold text-amber-800 shadow-2xs">
                            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                            <span>Handpicked Outdoor &amp; Cultural Escapes</span>
                        </div>
                        <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#18181B]">
                            Discover unforgettable local{' '}
                            <span className="underline decoration-[#FFD643] decoration-4 underline-offset-4">
                                experiences
                            </span>
                        </h1>
                        <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                            Pick a date, lock in your live time slot in seconds, and explore with certified local guides across India.
                        </p>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-4 pt-1 text-xs font-medium text-stone-700">
                            <span className="inline-flex items-center gap-1.5 bg-white/80 px-2.5 py-1.5 rounded-lg border border-stone-200/80">
                                <ShieldCheck className="w-4 h-4 text-amber-600" />
                                Certified Guides
                            </span>
                            <span className="inline-flex items-center gap-1.5 bg-white/80 px-2.5 py-1.5 rounded-lg border border-stone-200/80">
                                <Clock className="w-4 h-4 text-amber-600" />
                                Real-Time Slots
                            </span>
                            <span className="inline-flex items-center gap-1.5 bg-white/80 px-2.5 py-1.5 rounded-lg border border-stone-200/80">
                                <Compass className="w-4 h-4 text-amber-600" />
                                Free Pre-Slot Cancellation
                            </span>
                        </div>
                    </div>
                </section>
            )}

            {/* Filter & Sort Toolbar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-2xs">
                {/* Scrollable Location Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                    <button
                        type="button"
                        onClick={() => updateFilterParam('location', 'all')}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                            locationFromURL === 'all'
                                ? 'bg-[#FFD643] text-[#18181B] font-semibold shadow-2xs'
                                : 'bg-stone-100 text-stone-600 hover:bg-amber-50 hover:text-[#18181B]'
                        }`}
                    >
                        All Locations
                    </button>
                    {locations.map((loc) => (
                        <button
                            type="button"
                            key={loc}
                            onClick={() => updateFilterParam('location', loc)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                                locationFromURL === loc
                                    ? 'bg-[#FFD643] text-[#18181B] font-semibold shadow-2xs'
                                    : 'bg-stone-100 text-stone-600 hover:bg-amber-50 hover:text-[#18181B]'
                            }`}
                        >
                            {loc}
                        </button>
                    ))}
                </div>

                {/* Count + Sort */}
                <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-stone-100">
                    <span className="text-xs sm:text-sm text-stone-500 font-medium">
                        {loading ? 'Loading...' : `${total} experience${total === 1 ? '' : 's'}`}
                    </span>

                    <select
                        aria-label="Sort experiences"
                        value={sortFromURL}
                        onChange={(e) => updateFilterParam('sort', e.target.value)}
                        className="min-h-[42px] bg-stone-50 border border-stone-200 text-[#18181B] text-xs sm:text-sm font-medium rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 cursor-pointer"
                    >
                        <option value="default">Sort: Featured</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                    </select>
                </div>
            </div>

            {/* Loading Skeletons */}
            {loading && !experiences.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="bg-white rounded-2xl border border-stone-200 overflow-hidden animate-pulse"
                        >
                            <div className="h-48 bg-amber-50" />
                            <div className="p-4 space-y-3">
                                <div className="h-5 bg-stone-200 rounded w-3/4" />
                                <div className="h-4 bg-stone-100 rounded w-1/2" />
                                <div className="h-8 bg-stone-100 rounded w-full" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : !loading && experiences.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-12 text-center space-y-4">
                    <p className="text-base sm:text-lg font-medium text-stone-700">
                        {searchTermFromURL
                            ? `No experiences found matching "${searchTermFromURL}".`
                            : 'No experiences available for the selected filters.'}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearAllFilters}
                            className="min-h-[44px] px-5 rounded-xl bg-[#FFD643] hover:bg-[#F5C316] text-sm font-semibold text-[#18181B] transition cursor-pointer"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
                    {experiences.map((exp) => (
                        <article
                            key={exp._id}
                            className="group bg-white rounded-2xl border border-stone-200/90 shadow-xs hover:shadow-lg hover:border-amber-300 hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col"
                        >
                            <Link to={`/experience/${exp._id}`} className="relative block h-48 overflow-hidden bg-amber-50">
                                <ImageWithFallback
                                    src={exp.image}
                                    alt={exp.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                                {exp.duration && (
                                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-semibold text-[#18181B] shadow-xs">
                                        <Clock className="w-3 h-3 text-amber-500" />
                                        {exp.duration}
                                    </span>
                                )}
                            </Link>

                            <div className="p-4 sm:p-5 flex flex-col justify-between grow space-y-4">
                                <div className="space-y-2.5">
                                    {exp.location && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FEF7DC] border border-amber-200/70 rounded-full text-amber-900 text-xs font-medium">
                                            <MapPin className="w-3 h-3 text-amber-600 shrink-0" />
                                            <span>{exp.location}</span>
                                        </span>
                                    )}

                                    <h2 className="font-[var(--font-display)] text-base sm:text-lg font-bold text-[#18181B] leading-snug">
                                        <Link to={`/experience/${exp._id}`} className="hover:text-amber-700 transition-colors">
                                            {exp.title}
                                        </Link>
                                    </h2>

                                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-2">
                                        {exp.description}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                                    <div>
                                        <span className="block text-[11px] uppercase tracking-wide text-stone-400 font-medium">
                                            From
                                        </span>
                                        <p className="text-lg sm:text-xl font-bold text-[#18181B] leading-tight">
                                            {formatCurrency(exp.price)}
                                        </p>
                                    </div>

                                    <Link
                                        to={`/experience/${exp._id}`}
                                        className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 bg-[#FFD643] hover:bg-[#F5C316] rounded-xl text-sm font-semibold text-[#18181B] shadow-2xs transition-colors"
                                    >
                                        <span>Book</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </Link>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                        type="button"
                        disabled={pageFromURL <= 1}
                        onClick={() => updateFilterParam('page', String(pageFromURL - 1))}
                        className="min-h-[44px] px-4 rounded-xl bg-white border border-stone-200 text-sm font-medium text-[#18181B] hover:border-amber-300 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition"
                    >
                        Previous
                    </button>
                    <span className="text-sm font-medium text-stone-600 px-2">
                        Page {pageFromURL} of {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={pageFromURL >= totalPages}
                        onClick={() => updateFilterParam('page', String(pageFromURL + 1))}
                        className="min-h-[44px] px-4 rounded-xl bg-white border border-stone-200 text-sm font-medium text-[#18181B] hover:border-amber-300 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};

export default HomePage;
