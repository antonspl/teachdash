package com.teachdash.homework.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.homework.persistence.HomeworkRepository;
import com.teachdash.homework.persistence.HomeworkRepository.WaitingRow;

@Service
public class HomeworkWaitingService {

	private final HomeworkRepository homework;

	HomeworkWaitingService(HomeworkRepository homework) {
		this.homework = homework;
	}

	public HomeworkWaiting waiting(UUID teacherId) {
		List<HomeworkWaiting.Student> students = new ArrayList<>();
		int total = 0;
		UUID currentStudent = null;
		List<HomeworkWaiting.Course> courses = null;
		int studentCount = 0;
		for (WaitingRow row : homework.findWaiting(teacherId)) {
			if (!row.studentId().equals(currentStudent)) {
				if (currentStudent != null) {
					students.add(new HomeworkWaiting.Student(currentStudent, studentCount, courses));
				}
				currentStudent = row.studentId();
				courses = new ArrayList<>();
				studentCount = 0;
			}
			courses.add(new HomeworkWaiting.Course(row.courseId(), row.courseTitle(), row.count()));
			studentCount += row.count();
			total += row.count();
		}
		if (currentStudent != null) {
			students.add(new HomeworkWaiting.Student(currentStudent, studentCount, courses));
		}
		return new HomeworkWaiting(total, students);
	}
}
