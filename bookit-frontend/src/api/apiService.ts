import axios from 'axios';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export interface Experience {
    _id: string;
    title: string;
    price: number;
    duration: string;
    image: string;
    location: string;
    description: string;
}

export interface Slot {
    _id: string;
    date: string;
    time: string;
    capacity: number;
    bookedCount: number;
    isAvailable: boolean;
}

export interface ExperienceDetail extends Experience {
    slots: Slot[];
}

export type ExperienceSortOption = 'default' | 'price_asc' | 'price_desc';

export interface ExperienceQueryParams {
    search?: string;
    location?: string;
    sort?: ExperienceSortOption;
    page?: number;
    limit?: number;
}

export interface PaginatedExperiencesResponse {
    items: Experience[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    locations: string[];
}

export interface CheckoutBookingData {
    experienceId: string;
    experienceTitle: string;
    originalPrice: number;
    quantity: number;
    subtotal: number;
    taxes: number;
    finalPrice: number;
    selectedSlot: Slot;
    idempotencyKey: string;
}

export interface CreateBookingPayload {
    experienceId: string;
    slotDate: string;
    slotTime: string;
    userName: string;
    userEmail: string;
    finalPrice: number;
    promoCodeUsed?: string;
    quantity: number;
}

export interface CreateBookingResponse {
    message: string;
    bookingId: string;
    finalPrice: number;
    deduplicated?: boolean;
}

export interface BookingExperienceSummary {
    _id: string;
    title: string;
    location?: string;
    duration?: string;
    image?: string;
    price?: number;
}

export interface BookingRecord {
    _id: string;
    experienceId: BookingExperienceSummary | string;
    slotDate: string;
    slotTime: string;
    quantity: number;
    userName: string;
    userEmail: string;
    promoCodeUsed?: string;
    subtotal?: number;
    taxes?: number;
    discountAmount?: number;
    finalPrice: number;
    status: 'confirmed' | 'cancelled';
    isConfirmed: boolean;
    cancelledAt?: string;
    createdAt?: string;
}

export interface CancelBookingResponse {
    message: string;
    bookingId: string;
    status: 'cancelled';
}

export interface PromoDetails {
    type: 'percentage' | 'flat';
    value: number;
    description: string;
}

export interface PromoValidationResponse {
    isValid: boolean;
    discountAmount: number;
    finalPrice: number;
    promoCode?: string;
    message?: string;
    promoDetails?: PromoDetails;
}

export const fetchExperiences = async (search?: string): Promise<Experience[]> => {
    const url = search
        ? `${API_BASE_URL}/experiences?search=${encodeURIComponent(search)}`
        : `${API_BASE_URL}/experiences`;

    const { data } = await axios.get<Experience[]>(url);
    return data;
};

export const fetchExperiencesPaginated = async (
    params: ExperienceQueryParams
): Promise<PaginatedExperiencesResponse> => {
    const searchParams = new URLSearchParams({ paginated: 'true' });

    if (params.search && params.search.trim().length > 0) {
        searchParams.set('search', params.search.trim());
    }
    if (params.location && params.location !== 'all') {
        searchParams.set('location', params.location);
    }
    if (params.sort && params.sort !== 'default') {
        searchParams.set('sort', params.sort);
    }
    if (params.page) {
        searchParams.set('page', String(params.page));
    }
    if (params.limit) {
        searchParams.set('limit', String(params.limit));
    }

    const { data } = await axios.get<PaginatedExperiencesResponse>(
        `${API_BASE_URL}/experiences?${searchParams.toString()}`
    );
    return data;
};

export const fetchExperienceDetails = async (id: string): Promise<ExperienceDetail> => {
    const { data } = await axios.get<ExperienceDetail>(`${API_BASE_URL}/experiences/${id}`);
    return data;
};

export const createBooking = async (
    bookingData: CreateBookingPayload,
    idempotencyKey?: string
): Promise<CreateBookingResponse> => {
    const { data } = await axios.post<CreateBookingResponse>(`${API_BASE_URL}/bookings`, bookingData, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
    return data;
};

export const fetchBookingById = async (bookingId: string): Promise<BookingRecord> => {
    const { data } = await axios.get<BookingRecord>(`${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}`);
    return data;
};

export const fetchBookingsByEmail = async (email: string): Promise<BookingRecord[]> => {
    const { data } = await axios.get<BookingRecord[]>(
        `${API_BASE_URL}/bookings?email=${encodeURIComponent(email.trim())}`
    );
    return data;
};

export const cancelBooking = async (bookingId: string): Promise<CancelBookingResponse> => {
    const { data } = await axios.patch<CancelBookingResponse>(
        `${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}/cancel`
    );
    return data;
};

export const validatePromoCode = async (code: string, originalPrice: number): Promise<PromoValidationResponse> => {
    const { data } = await axios.post<PromoValidationResponse>(`${API_BASE_URL}/promo/validate`, {
        code,
        originalPrice,
    });
    return data;
};
