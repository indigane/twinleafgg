
export function MoreThan(value: number) {
  return {};
}

export function LessThan(value: number) {
  return {};
}

export function Transaction(): MethodDecorator {
  return function (target: any, propertyKey: string | symbol, descriptor: PropertyDescriptor) {};
}

export class TransactionManager {}

export class EntityManager {}
