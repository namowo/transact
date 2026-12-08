---
title: Adding a study
icon: i-lucide-book-plus
order: 3
description: From study details through planning and data entry to publication.
card: true
---

A study collects one transfer experiment: what was planned, what happened and what was measured.

Create a study under **Laboratory → Studies**. It belongs to your laboratory. Every member can edit its details; entering its data needs the [Enter study data](/docs/users-and-permissions#laboratory-permissions) permission.

## Entering a study for another laboratory

Administrators with **Edit data of all laboratories** can set up a study on behalf of a laboratory, for example before the laboratory takes over:

1. Under **Laboratory → Methods**, pick the laboratory at the top and add the methods its study uses.
2. Create the study and choose that laboratory in the study details.
3. Plan the study and enter its data as usual. Data entry offers the methods of the study's laboratory.

A laboratory's admins can switch this off for their laboratory under its settings.

## Study details

Title, authors, abstract, the corresponding author and, if published, journal, year and DOI. Choose the purpose:

- **Plan a transfer experiment**: you only plan the scenarios, for example before running the experiment.
- **Add data to repository**: you also enter the data, and the study can be published.

You can switch the purpose later.

## Planning

Describe the **scenarios** of the experiment: the setting and the contacts that were meant to happen. The **planning checklist** walks you through what to decide; tick items off and add notes as you go. Download it as Excel to also plan individuals and items, and upload that planning sheet again when adding data.

## Adding data

Data is entered per scenario, in five tabs:

- **Individuals**: The people taking part, with sex, age and shedding propensity.
- **Items**: The objects that were touched, sampled or carried DNA.
- **Contacts**: Who or what touched what, how and for how long – also chains of contacts, where one contact follows another.
- **Samples**: What was sampled after the contacts, and with which sampling method.
- **Results**: Quantification, PCR profiles and their contributors, with the methods used.

Fill in the tables directly, or upload a planning sheet to create individuals and items in one go. **Guide me** on the data entry page walks you through the order.

## Quality check and publication

1. When the data is complete, choose **Submit for quality check**.
2. A quality checker reviews it and comments on fields and records. They either **pass** it or **request changes**.
3. If changes are requested, answer the comments, fix the data and **resubmit**. The reviewer sees what changed since the last round.
4. A study that passes is **published**: everyone can see it and download its data.

### Changing a published study

- **Minor edits**: you can still correct the study's details (title, authors, abstract, journal, year, DOI and the corresponding author). The corrections go public right away. Quality checkers can see them under **Minor edits** in the quality review.
- **Major edits**: the study's data (scenarios, individuals, items, contacts, samples and results) is locked once it passes. To change it, choose **Start new version** on the study. The checked version stays published and available for download. Once your changes are done, resubmit the study. The new version replaces the published one only after it passes the quality check. Until then, others see the study's details and can download the checked version, but not the data you are changing.

**All studies** always shows the published version of each study, as it passed its quality check; your laboratory's own list shows your studies as they are now. Admins who work on other laboratories' studies find them as they are now under **Admin > Current studies**.
