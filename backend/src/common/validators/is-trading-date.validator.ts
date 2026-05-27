import {
    registerDecorator,
    ValidationOptions,
    ValidatorConstraint,
    ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isTradingDate', async: false })
export class IsTradingDateConstraint implements ValidatorConstraintInterface {
  validate(value: any): boolean {
    // Allows ISO 8601 date string or Date object
    // Checks that date is not in the future (must be today or earlier)
    if (typeof value !== 'string' && !(value instanceof Date)) {
      return false;
    }

    try {
      const date = typeof value === 'string' ? new Date(value) : value;
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);

      // Date must be valid and not in the future
      return date.getTime() <= today.getTime();
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return 'date must be a valid ISO 8601 date not in the future';
  }
}

export function IsTradingDate(options?: ValidationOptions) {
  return function (target: object, propertyName: string) {
    registerDecorator({
      target: target.constructor as Function,
      propertyName,
      options,
      constraints: [],
      validator: IsTradingDateConstraint,
    });
  };
}
