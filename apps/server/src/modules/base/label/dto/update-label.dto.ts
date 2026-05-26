import { CreateLabelDto } from './create-label.dto';

export class UpdateLabelDto {
  contentTemplate?: CreateLabelDto['contentTemplate'];
  variables?: CreateLabelDto['variables'];
  width?: CreateLabelDto['width'];
  height?: CreateLabelDto['height'];
  orientation?: CreateLabelDto['orientation'];
  status?: CreateLabelDto['status'];
  remark?: CreateLabelDto['remark'];
}