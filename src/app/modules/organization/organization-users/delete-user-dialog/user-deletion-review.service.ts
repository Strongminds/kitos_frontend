import { Injectable } from '@angular/core';
import { BehaviorSubject, catchError, forkJoin, map, Observable, of, shareReplay, tap } from 'rxjs';
import {
  type APIUserDeletionReviewAssignmentResponseDTO,
  type APIUserDeletionReviewUserResponseDTO,
  UsersInternalV2Service,
} from 'src/app/api/v2';
import { userHasAnyAvailableRights } from 'src/app/shared/helpers/user-role.helpers';
import type { UserRoleAssignment } from 'src/app/shared/models/organization/organization-user/organization-user.model';
import {
  type TransferRoleOptions,
  type UserDeletionReview,
  type UserDeletionReviewBatch,
  type UserDeletionReviewState,
  type UserDeletionReviewUser,
  UserDeletionReviewStatus,
} from 'src/app/shared/models/organization/organization-user/user-deletion-review.types';
import { RoleOptionTypeService } from 'src/app/shared/services/role-option-type.service';

const blockedReview: UserDeletionReviewState = { status: UserDeletionReviewStatus.Blocked };

@Injectable({ providedIn: 'root' })
export class UserDeletionReviewService {
  constructor(
    private readonly usersApi: UsersInternalV2Service,
    private readonly roleOptions: RoleOptionTypeService,
  ) {}

  public createReviews(
    organizationUuid: string,
    users: { userUuid: string; userName: string }[],
  ): UserDeletionReviewBatch {
    const options$ = this.loadRoleOptions(organizationUuid);
    const reviews = new Map<string, UserDeletionReview>();
    const reviewRows = users.map(({ userUuid, userName }) => {
      const existing = userUuid && reviews.get(userUuid);
      if (existing) return existing;

      const review = this.createReview(organizationUuid, userUuid, userName, options$);
      if (userUuid) reviews.set(userUuid, review);
      return review;
    });

    return {
      reviews: reviewRows,
      load: () => this.loadReviewBatch(organizationUuid, reviewRows, options$),
    };
  }

  private createReview(
    organizationUuid: string,
    userUuid: string,
    userName: string,
    options$: Observable<TransferRoleOptions | null>,
  ): UserDeletionReview {
    const state$ = new BehaviorSubject<UserDeletionReviewState>({ status: UserDeletionReviewStatus.Loading });
    return {
      organizationUuid,
      userUuid,
      userName,
      state$,
      reload: () => this.loadReviewData(organizationUuid, userUuid ? [userUuid] : [], options$).pipe(
        map(({ users, options }) => this.toReviewState(users.get(userUuid), userName, options)),
        tap((state) => state$.next(state)),
      ),
    };
  }

  private loadReviewBatch(
    organizationUuid: string,
    reviews: UserDeletionReview[],
    options$: Observable<TransferRoleOptions | null>,
  ): Observable<void> {
    const uniqueReviews = new Set(reviews);
    const userUuids = Array.from(uniqueReviews, (review) => review.userUuid).filter(Boolean);
    return this.loadReviewData(organizationUuid, userUuids, options$).pipe(
      map(({ users, options }) => {
        for (const review of uniqueReviews) {
          review.state$.next(this.toReviewState(users.get(review.userUuid), review.userName, options));
        }
      }),
    );
  }

  private loadRoleOptions(organizationUuid: string): Observable<TransferRoleOptions | null> {
    return forkJoin({
      units: this.roleOptions.getAvailableOptions(organizationUuid, 'organization-unit'),
      systems: this.roleOptions.getAvailableOptions(organizationUuid, 'it-system-usage'),
      contracts: this.roleOptions.getAvailableOptions(organizationUuid, 'it-contract'),
      dataProcessing: this.roleOptions.getAvailableOptions(organizationUuid, 'data-processing'),
    }).pipe(
      map((options) => Object.values(options).every(Array.isArray) ? options : null),
      catchError(() => of(null)),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }

  private loadReviewData(
    organizationUuid: string,
    userUuids: string[],
    options$: Observable<TransferRoleOptions | null>,
  ): Observable<{ users: Map<string, APIUserDeletionReviewUserResponseDTO>; options: TransferRoleOptions | null }> {
    const unavailable = { users: new Map<string, APIUserDeletionReviewUserResponseDTO>(), options: null };
    if (userUuids.length === 0) return of(unavailable);

    return forkJoin({ users: this.lookupUsers(organizationUuid, userUuids), options: options$ }).pipe(
      catchError(() => of(unavailable)),
    );
  }

  private lookupUsers(organizationUuid: string, userUuids: string[]): Observable<Map<string, APIUserDeletionReviewUserResponseDTO>> {
    return this.usersApi.postSingleUsersInternalV2ReviewDeletion({
      organizationUuid,
      aPIUserDeletionReviewRequestDTO: { userUuids },
    }).pipe(
      map(({ users, missingUserUuids }) => {
        const missing = new Set(missingUserUuids);
        const found = new Map<string, APIUserDeletionReviewUserResponseDTO>();
        for (const user of users ?? []) {
          if (user.userUuid && !missing.has(user.userUuid)) found.set(user.userUuid, user);
        }
        return found;
      }),
    );
  }

  private toReviewState(
    response: APIUserDeletionReviewUserResponseDTO | undefined,
    userName: string,
    options: TransferRoleOptions | null,
  ): UserDeletionReviewState {
    if (!response || !options) return blockedReview;

    const user = this.mapUser(response, userName);
    if (!user) return blockedReview;

    const hasRoles = userHasAnyAvailableRights(user, options.units, options.systems, options.contracts, options.dataProcessing);
    return { status: UserDeletionReviewStatus.Ready, user, options, hasRoles };
  }

  private mapUser(response: APIUserDeletionReviewUserResponseDTO, userName: string): UserDeletionReviewUser | undefined {
    const { userUuid, displayName } = response;
    const units = this.mapAssignments(response.unitRights);
    const systems = this.mapAssignments(response.systemRights);
    const contracts = this.mapAssignments(response.contractRights);
    const dataProcessing = this.mapAssignments(response.dataProcessingRights);
    if (!userUuid || !units || !systems || !contracts || !dataProcessing) return undefined;

    return {
      Uuid: userUuid,
      Name: displayName ?? userName,
      OrganizationUnitRights: units,
      ItSystemRights: systems,
      ItContractRights: contracts,
      DataProcessingRegistrationRights: dataProcessing,
    };
  }

  private mapAssignments(assignments?: APIUserDeletionReviewAssignmentResponseDTO[] | null): UserRoleAssignment[] | undefined {
    if (!Array.isArray(assignments)) return undefined;

    const mapped: UserRoleAssignment[] = [];
    for (const { assignmentId, roleUuid, roleName, entityUuid, entityName } of assignments) {
      if (assignmentId == null || !roleUuid || !entityUuid) return undefined;
      mapped.push({
        role: { id: assignmentId, uuid: roleUuid, name: roleName ?? '' },
        entity: { uuid: entityUuid, name: entityName ?? '' },
      });
    }
    return mapped;
  }
}
