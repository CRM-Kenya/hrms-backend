/**
 * Validation error class
 */
export class ValidationError extends Error {
    type: string
    title: string
    'invalid-params': { name: string; reason: string }[]

    constructor(
        type: string,
        title: string,
        invalidParams: { name: string; reason: string }[],
    ) {
        super(title)
        this.type = type
        this.title = title
        this['invalid-params'] = invalidParams
    }
}
