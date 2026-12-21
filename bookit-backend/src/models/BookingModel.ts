import mongoose, { Schema, Document } from 'mongoose';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface IBooking extends Document<mongoose.Types.ObjectId> {
    experienceId: mongoose.Types.ObjectId;
    slotDate: Date;
    slotTime: string;
    quantity: number;
    userName: string;
    userEmail: string;
    promoCodeUsed?: string;
    subtotal?: number;
    taxes?: number;
    discountAmount?: number;
    finalPrice: number;
    status: BookingStatus;
    isConfirmed: boolean;
    cancelledAt?: Date;
    idempotencyKey?: string;
}

const BookingSchema = new Schema<IBooking>(
    {
        experienceId: { type: Schema.Types.ObjectId, ref: 'Experience', required: true, index: true },
        slotDate: { type: Date, required: true },
        slotTime: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        userName: { type: String, required: true },
        userEmail: { type: String, required: true, index: true },
        promoCodeUsed: { type: String },
        subtotal: { type: Number, min: 0 },
        taxes: { type: Number, min: 0 },
        discountAmount: { type: Number, min: 0, default: 0 },
        finalPrice: { type: Number, required: true, min: 0 },
        status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed', index: true },
        isConfirmed: { type: Boolean, default: true },
        cancelledAt: { type: Date },
        idempotencyKey: { type: String, unique: true, sparse: true },
    },
    { timestamps: true }
);

const Booking = mongoose.model<IBooking>('Booking', BookingSchema);
export default Booking;
