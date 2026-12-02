import { defineConfig } from 'orval'

export default defineConfig({
    openapi: {
        input: './api-docs/_openapi.json',
        output: {
            mode: 'split',
            target: 'src/domain/types/models/api.ts',
            mock: false,
            clean: true,
        },
        hooks: {
            afterAllFilesWrite: ['eslint --fix', 'prettier --write'],
        },
    },
})
