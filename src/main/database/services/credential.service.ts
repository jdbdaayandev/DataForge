import { safeStorage } from 'electron'

import type {
    CredentialStorageStatus
} from '../../../shared/types/connection-profile.types'

import {
    DatabaseError
} from '../errors/database.error'

export class CredentialService {

    isAvailable(): boolean {

        if (!safeStorage.isEncryptionAvailable()) {

            return false
        }

        // Reject insecure Linux fallback storage.

        if (
            process.platform === 'linux' &&
            safeStorage.getSelectedStorageBackend() ===
                'basic_text'
        ) {

            return false
        }

        return true
    }

    getStatus(): CredentialStorageStatus {

        const available = this.isAvailable()

        return {

            available,

            message: available

                ? 'Secure credential storage is available.'

                : 'Secure credential storage is unavailable.'
        }
    }

    private ensureAvailable(): void {

        if (!this.isAvailable()) {

            throw new DatabaseError(

                'UNSUPPORTED_OPERATION',

                'Secure credential storage is unavailable. ' +
                'Connect without saving your password.'
            )
        }
    }

    encrypt(value: string): string {

        this.ensureAvailable()

        if (typeof value !== 'string') {

            throw new DatabaseError(

                'INVALID_CONFIGURATION',

                'Invalid credential value.'
            )
        }

        try {

            return safeStorage

                .encryptString(value)

                .toString('base64')

        } catch {

            throw new DatabaseError(

                'UNKNOWN_ERROR',

                'Unable to encrypt the credential.'
            )
        }
    }

    decrypt(value: string): string {

        this.ensureAvailable()

        try {

            const encrypted = Buffer.from(

                value,

                'base64'
            )

            return safeStorage.decryptString(
                encrypted
            )

        } catch {

            throw new DatabaseError(

                'UNKNOWN_ERROR',

                'Unable to decrypt the saved credential. ' +
                'Please enter the credential again.'
            )
        }
    }
}

export const credentialService =
    new CredentialService()