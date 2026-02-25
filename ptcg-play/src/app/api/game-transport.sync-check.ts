/**
 * GameTransport Interface Sync Check
 *
 * This file provides compile-time verification that GameTransport interface
 * covers all the SocketService methods we use. If SocketService adds new
 * public methods that GameTransport doesn't have, this file will fail to compile.
 *
 * REBASE GUARD: After rebasing, if this file has compile errors, it means
 * SocketService has new methods that need to be added to GameTransport interface
 * and implemented in both SocketGameTransportAdapter and LocalGameTransportService.
 *
 * This prevents silent runtime failures where code calls transport methods
 * that don't exist on the local transport.
 */

import { GameTransport } from './game-transport';
import { SocketService } from './socket.service';

/**
 * Type utility: Extract public method names from a class.
 * Excludes constructor and private members.
 */
type PublicMethodNames<T> = {
  [K in keyof T]: T[K] extends (...args: any[]) => any ? K : never;
}[keyof T];

/**
 * Type utility: Extract public property names from a class.
 */
type PublicPropertyNames<T> = {
  [K in keyof T]: T[K] extends (...args: any[]) => any ? never : K;
}[keyof T];

/**
 * These are SocketService members that are intentionally NOT part of GameTransport
 * because they are socket-specific implementation details.
 *
 * When SocketService adds new public members, either:
 * 1. Add them to GameTransport (if they should be available in local mode)
 * 2. Add them to this exclusion list (if they're socket-specific)
 */
type SocketOnlyMembers =
  | 'socket'  // Raw socket.io instance - internal implementation detail
  ;

/**
 * Members that GameTransport must have (SocketService public API minus exclusions).
 */
type RequiredTransportMembers = Exclude<keyof SocketService, SocketOnlyMembers>;

/**
 * Compile-time assertion: GameTransport must have all required members.
 * If this type resolves to 'never', compilation succeeds.
 * If SocketService has members not in GameTransport or SocketOnlyMembers, this fails.
 */
type MissingFromTransport = Exclude<RequiredTransportMembers, keyof GameTransport>;

/**
 * This assignment will fail to compile if MissingFromTransport is not 'never'.
 * The error message will show which members are missing.
 *
 * Example error if SocketService adds 'newMethod()' not in GameTransport:
 *   Type 'never' is not assignable to type '"newMethod"'.
 */
const _syncCheck: MissingFromTransport extends never ? true : MissingFromTransport = true;

/**
 * Runtime export to prevent tree-shaking this file.
 * This function is never called but ensures the module is included in compilation.
 */
export function gameTransportSyncCheckMarker(): void {
  // This function exists only to make the module importable.
  // The actual check happens at compile time via the type assertions above.
  void _syncCheck;
}
