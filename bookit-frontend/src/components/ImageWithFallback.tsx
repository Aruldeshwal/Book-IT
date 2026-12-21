import React, { useState } from 'react';
import { FALLBACK_IMAGE_URL } from '../utils/formatters';

interface ImageWithFallbackProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    src: string;
    alt: string;
}

const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({ src, alt, ...rest }) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const resolvedSrc = !src || failedSrc === src ? FALLBACK_IMAGE_URL : src;

    return (
        <img
            src={resolvedSrc}
            alt={alt}
            onError={() => setFailedSrc(src)}
            {...rest}
        />
    );
};

export default ImageWithFallback;
