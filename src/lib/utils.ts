import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

const M3_TYPE_SCALE = [
    'display-large', 'display-medium', 'display-small',
    'headline-large', 'headline-medium', 'headline-small',
    'title-large', 'title-medium', 'title-small',
    'body-large', 'body-medium', 'body-small',
    'label-large', 'label-medium', 'label-small',
];

// Teach tailwind-merge about the M3 type scale so `text-title-large` is treated as
// a font-size (not a color) and doesn't clobber `text-on-surface` & co.
const twMerge = extendTailwindMerge({
    extend: {
        classGroups: {
            'font-size': [{ text: M3_TYPE_SCALE }],
            shadow: [{ shadow: ['elevation-1', 'elevation-2', 'elevation-3', 'elevation-4'] }],
        },
    },
})

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}
