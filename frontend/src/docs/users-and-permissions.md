---
title: Users & permissions
icon: i-lucide-users
order: 2
description: Members, groups and what each permission allows.
card: true
---

What someone may do depends on the groups they are in. A group bundles permissions; a user has every permission of all their groups.

## What every member can do

- See all studies of their laboratory, and every published study.
- Create studies for their laboratory and edit the study details.
- Download data and save data models.

Everything else comes from groups.

## Groups of a laboratory

- **Members**: Everyone in the laboratory joins it automatically. Grants entering study data and managing methods.
- **Lab administrator**: Manages members, groups, settings and methods, and may edit the shared lists (item categories, kits, devices, …). The founder of a laboratory gets it.

Lab admins can add their own groups under **Laboratory → Groups**, for example a "Method managers" group that only grants managing methods. A laboratory's groups can only hold the permissions below.

## Laboratory permissions

| Permission | Allows |
| --- | --- |
| Enter study data | Add and edit scenarios, individuals, items, contacts, samples and results of the laboratory's studies. |
| Manage laboratory methods | Add, edit and delete the laboratory's methods. |
| Manage laboratory members | Invite users, approve join requests, assign groups and remove members. |
| Manage laboratory groups | Create and edit the laboratory's own groups. |
| Manage laboratory settings | Edit the planning checklist and decide whether platform admins may edit your data. |

Nobody can grant a permission they don't hold themselves. A lab admin who isn't in the Members group can't hand out data entry either.

## Managing members

Lab admins do this under **Laboratory → Users**:

- **Approve or deny** requests to join the laboratory.
- **Invite** someone by email and choose their groups right away. Until they accept, you can resend or withdraw the invitation.
- **Change groups** of a member, for example take someone out of Members so they can only read.
- **Remove** someone from the laboratory. They leave all its groups; their studies stay with the laboratory.

## Platform roles

Some roles span all laboratories and are given by platform administrators: **Quality checkers** review studies before publication, and **Administrators** run the platform: users, laboratories, the shared lists and the legal pages. Moving a user to another laboratory is also done by an administrator.
