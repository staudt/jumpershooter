import * as planck from 'planck';
import type { BodyUserData } from './PhysicsWorld';

export type CollisionCallback = (
  fixtureA: planck.Fixture,
  fixtureB: planck.Fixture,
  contact: planck.Contact
) => void;

interface CollisionPair {
  typeA: string;
  typeB: string;
  callback: CollisionCallback;
}

export class CollisionHandler {
  private beginCallbacks: CollisionPair[] = [];
  private endCallbacks: CollisionPair[] = [];

  // Register a callback for when two types of objects start colliding
  onBeginContact(
    typeA: string,
    typeB: string,
    callback: CollisionCallback
  ): void {
    this.beginCallbacks.push({ typeA, typeB, callback });
  }

  // Register a callback for when two types of objects stop colliding
  onEndContact(
    typeA: string,
    typeB: string,
    callback: CollisionCallback
  ): void {
    this.endCallbacks.push({ typeA, typeB, callback });
  }

  beginContact(contact: planck.Contact): void {
    this.processContact(contact, this.beginCallbacks);
  }

  endContact(contact: planck.Contact): void {
    this.processContact(contact, this.endCallbacks);
  }

  private processContact(
    contact: planck.Contact,
    callbacks: CollisionPair[]
  ): void {
    const fixtureA = contact.getFixtureA();
    const fixtureB = contact.getFixtureB();
    const bodyA = fixtureA.getBody();
    const bodyB = fixtureB.getBody();

    const userDataA = bodyA.getUserData() as BodyUserData | null;
    const userDataB = bodyB.getUserData() as BodyUserData | null;

    if (!userDataA || !userDataB) return;

    const typeA = userDataA.type;
    const typeB = userDataB.type;

    for (const pair of callbacks) {
      // Check both orderings (A-B and B-A)
      if (pair.typeA === typeA && pair.typeB === typeB) {
        pair.callback(fixtureA, fixtureB, contact);
      } else if (pair.typeA === typeB && pair.typeB === typeA) {
        pair.callback(fixtureB, fixtureA, contact);
      }
    }
  }

  // Helper to check if contact involves a specific type
  static contactInvolvesType(
    contact: planck.Contact,
    type: string
  ): { fixture: planck.Fixture; other: planck.Fixture } | null {
    const fixtureA = contact.getFixtureA();
    const fixtureB = contact.getFixtureB();
    const bodyA = fixtureA.getBody();
    const bodyB = fixtureB.getBody();

    const userDataA = bodyA.getUserData() as BodyUserData | null;
    const userDataB = bodyB.getUserData() as BodyUserData | null;

    if (userDataA?.type === type) {
      return { fixture: fixtureA, other: fixtureB };
    }
    if (userDataB?.type === type) {
      return { fixture: fixtureB, other: fixtureA };
    }
    return null;
  }

  // Helper to get contact normal in world coordinates
  static getContactNormal(contact: planck.Contact): { x: number; y: number } | null {
    const manifold = contact.getWorldManifold(null);
    if (!manifold) return null;
    return { x: manifold.normal.x, y: manifold.normal.y };
  }

  // Check if a fixture is a sensor
  static isSensor(fixture: planck.Fixture): boolean {
    return fixture.isSensor();
  }

  // Get sensor type from fixture's body user data
  static getSensorType(fixture: planck.Fixture): string | null {
    if (!fixture.isSensor()) return null;
    const userData = fixture.getBody().getUserData() as BodyUserData | null;
    return userData?.sensorType ?? null;
  }

  clear(): void {
    this.beginCallbacks = [];
    this.endCallbacks = [];
  }
}
