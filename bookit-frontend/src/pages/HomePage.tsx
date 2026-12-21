import React, { useState, useEffect } from 'react';
import { fetchExperiencesPaginated } from '../api/apiService';
import type { Experience, ExperienceSortOption } from '../api/apiService';
import { Link, useSearchParams } from 'react-router-dom';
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

    if (loading && !experiences.length) {
        return <div className="text-center text-lg p-10 text-dark-text bg-bg-primary min-h-screen">Loading experiences... A moment, please.</div>;
    }

    if (error) {
        return <div className="text-center text-red-600 text-lg p-10 bg-bg-primary min-h-screen">{error}</div>;
    }

    return (
        <div className="px-0 md:px-8 py-2 md:py-6 bg-bg-primary min-h-screen space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mx-2 md:mx-0">
                <p className="text-sm text-[#6C6C6C]">
                    Showing {experiences.length} of {total} experience{total === 1 ? '' : 's'}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        aria-label="Filter by location"
                        value={locationFromURL}
                        onChange={(e) => updateFilterParam('location', e.target.value)}
                        className="bg-[#EDEDED] text-[#161616] text-sm rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                    >
                        <option value="all">All locations</option>
                        {locations.map((loc) => (
                            <option key={loc} value={loc}>
                                {loc}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Sort experiences"
                        value={sortFromURL}
                        onChange={(e) => updateFilterParam('sort', e.target.value)}
                        className="bg-[#EDEDED] text-[#161616] text-sm rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                    >
                        <option value="default">Sort: Featured</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                    </select>
                </div>
            </div>

            {!loading && experiences.length === 0 && (
                <p className="col-span-full text-center text-lg py-10 text-[#6C6C6C]">
                    {searchTermFromURL
                        ? `No experiences match your search criteria for "${searchTermFromURL}".`
                        : 'No experiences available for the selected filters.'}
                </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {experiences.map((exp) => (
                    <div
                        key={exp._id}
                        className="bg-[#F0F0F0] rounded-xl shadow-md overflow-hidden flex flex-col transition duration-300 hover:shadow-lg mx-2 md:mx-0"
                    >
                        <ImageWithFallback
                            src={exp.image}
                            alt={exp.title}
                            className="w-full h-44 object-cover flex-none"
                        />

                        <div className="px-4 py-4 flex flex-col justify-between grow space-y-4">
                            <div className="flex flex-col space-y-2">
                                <h3 className="text-base font-medium text-[#161616] leading-tight pr-2">
                                    {exp.title}
                                </h3>

                                {exp.location && (
                                    <span className="self-start px-2 py-1 bg-[#D6D6D6] rounded-md text-[#161616] text-xs font-medium leading-4 flex-none mt-0.5">
                                        {exp.location}
                                    </span>
                                )}

                                <p className="text-xs font-normal text-[#6C6C6C] leading-4 line-clamp-2">
                                    {exp.description}
                                </p>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <div className="flex items-end space-x-1.5">
                                    <span className="hidden sm:inline text-xs font-normal text-[#161616]">
                                        From
                                    </span>

                                    <p className="text-base md:text-xl font-medium text-[#161616] leading-tight">
                                        {formatCurrency(exp.price)}
                                    </p>
                                </div>

                                <Link
                                    to={`/experience/${exp._id}`}
                                    className="flex items-center justify-center px-2 py-1.5 text-dark-text text-sm font-medium bg-[#FFD643] rounded-md transition hover:opacity-90 shadow-sm"
                                    style={{ lineHeight: '18px' }}
                                >
                                    View Details
                                </Link>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                        type="button"
                        disabled={pageFromURL <= 1}
                        onClick={() => updateFilterParam('page', String(pageFromURL - 1))}
                        className="px-3 py-1.5 rounded-md bg-[#EDEDED] text-sm text-[#161616] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    >
                        Previous
                    </button>
                    <span className="text-sm text-[#6C6C6C]">
                        Page {pageFromURL} of {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={pageFromURL >= totalPages}
                        onClick={() => updateFilterParam('page', String(pageFromURL + 1))}
                        className="px-3 py-1.5 rounded-md bg-[#EDEDED] text-sm text-[#161616] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};

export default HomePage;
