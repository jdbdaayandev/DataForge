import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

export default defineConfig({

    resolve: {

        alias: {

            '@': resolve(
                __dirname,
                'src/renderer/src'
            ),

            '@renderer': resolve(
                __dirname,
                'src/renderer/src'
            ),

            '@shared': resolve(
                __dirname,
                'src/shared'
            )
        }
    },

    test: {

        environment: 'node',

        globals: false,

        include: [
            'tests/**/*.test.ts',
            'tests/**/*.test.tsx'
        ],

        clearMocks: true,

        restoreMocks: true,

        mockReset: true,

        testTimeout: 10000,

        coverage: {

            provider: 'v8',

            reporter: [
                'text',
                'html',
                'json'
            ],

            reportsDirectory: './coverage',

            include: [
                'src/main/database/mutations/**/*.ts',
                'src/renderer/src/features/data-grid/**/*.ts'
            ]
        }
    }
})