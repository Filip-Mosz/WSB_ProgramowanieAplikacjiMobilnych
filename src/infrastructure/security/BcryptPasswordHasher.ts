import bcrypt from 'bcryptjs';
import * as Crypto from 'expo-crypto';
import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';

let isFallbackRegistered = false;

function ensureRandomFallback(): void {
    if (isFallbackRegistered) return;

    bcrypt.setRandomFallback((len: number) => {
        return Array.from(Crypto.getRandomBytes(len));
    });

    isFallbackRegistered = true;
}

export class BcryptPasswordHasher implements IPasswordHasher {
    private readonly saltRounds = 10;

    public hash(plainText: string): string {
        // Rejestrujemy bezpieczny generator przed generowaniem soli.
        ensureRandomFallback();

        const salt = bcrypt.genSaltSync(this.saltRounds);
        return bcrypt.hashSync(plainText, salt);
    }

    public verify(plainText: string, hash: string): boolean {
        return bcrypt.compareSync(plainText, hash);
    }
}