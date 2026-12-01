import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { APIGDPRRegistrationsResponseDTO } from 'src/app/api/v2';
import { hasText, hasValue, recommendedField } from 'src/app/shared/helpers/registration-recommended-badges.helper';
import {
  selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletion,
  selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionResponsibleUser,
  selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionVerifiedDate,
  selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionVerificationDocumentation,
} from 'src/app/store/organization/ui-module-customization/selectors';

export function getPersonalDataDeletionRecommendedFields(
  store: Store,
  gdpr$: Observable<APIGDPRRegistrationsResponseDTO | undefined>,
) {
  const field = recommendedField(store, gdpr$);
  const section = selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletion;

  return [
    field(section, (gdpr) => hasValue(gdpr?.personalDataDeletionCapability)),
    field(section, (gdpr) => hasValue(gdpr?.personalDataDeletionMethod)),
    field(section, (gdpr) => hasValue(gdpr?.personalDataDeletionDeadlineType)),
    field(section, (gdpr) => hasText(gdpr?.personalDataDeletionProcedureDocumentation?.url)),
    field(selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionResponsibleUser, (gdpr) =>
      hasValue(gdpr?.personalDataDeletionResponsibleUser),
    ),
    field(selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionVerifiedDate, (gdpr) =>
      hasValue(gdpr?.personalDataDeletionVerifiedDate),
    ),
    field(selectITSystemUsageEnableAndRecommendedGdprPersonalDataDeletionVerificationDocumentation, (gdpr) =>
      hasText(gdpr?.personalDataDeletionVerificationDocumentation?.url),
    ),
  ];
}
