import {
  EC2Client,
  DescribeInstancesCommand,
  StartInstancesCommand,
  StopInstancesCommand,
  DescribeInstanceStatusCommand,
  type Reservation,
  type Instance,
} from "@aws-sdk/client-ec2";

const ec2Client = new EC2Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials:
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          ...(process.env.AWS_SESSION_TOKEN && {
            sessionToken: process.env.AWS_SESSION_TOKEN,
          }),
        }
      : undefined, // falls back to default credential chain (env, ~/.aws/credentials, IAM role)
});

export interface EC2Instance {
  instanceId: string;
  name: string;
  state: string;
  stateCode: number;
  type: string;
  publicIp: string | null;
  privateIp: string | null;
  publicDns: string | null;
  az: string;
  region: string;
  platform: string;
  launchTime: string | null;
  imageId: string;
  vpcId: string | null;
  subnetId: string | null;
  architecture: string;
  cpuCores: number;
  tags: Record<string, string>;
  securityGroups: { id: string; name: string }[];
  monitoring: string;
  rootDeviceType: string;
  rootDeviceName: string;
  iamProfile: string | null;
  keyName: string | null;
  hypervisor: string;
  virtualizationType: string;
}

function parseInstance(inst: Instance): EC2Instance {
  const tags: Record<string, string> = {};
  inst.Tags?.forEach((t) => {
    if (t.Key && t.Value) tags[t.Key] = t.Value;
  });

  return {
    instanceId: inst.InstanceId ?? "unknown",
    name: tags["Name"] ?? inst.InstanceId ?? "Unnamed",
    state: inst.State?.Name ?? "unknown",
    stateCode: inst.State?.Code ?? -1,
    type: inst.InstanceType ?? "unknown",
    publicIp: inst.PublicIpAddress ?? null,
    privateIp: inst.PrivateIpAddress ?? null,
    publicDns: inst.PublicDnsName ?? null,
    az: inst.Placement?.AvailabilityZone ?? "unknown",
    region: (inst.Placement?.AvailabilityZone ?? "us-east-1").slice(0, -1),
    platform: inst.Platform ?? "linux",
    launchTime: inst.LaunchTime?.toISOString() ?? null,
    imageId: inst.ImageId ?? "unknown",
    vpcId: inst.VpcId ?? null,
    subnetId: inst.SubnetId ?? null,
    architecture: inst.Architecture ?? "unknown",
    cpuCores: inst.CpuOptions?.CoreCount ?? 0,
    tags,
    securityGroups:
      inst.SecurityGroups?.map((sg) => ({
        id: sg.GroupId ?? "",
        name: sg.GroupName ?? "",
      })) ?? [],
    monitoring: inst.Monitoring?.State ?? "disabled",
    rootDeviceType: inst.RootDeviceType ?? "unknown",
    rootDeviceName: inst.RootDeviceName ?? "unknown",
    iamProfile: inst.IamInstanceProfile?.Arn ?? null,
    keyName: inst.KeyName ?? null,
    hypervisor: inst.Hypervisor ?? "unknown",
    virtualizationType: inst.VirtualizationType ?? "unknown",
  };
}

export async function listInstances(): Promise<EC2Instance[]> {
  const command = new DescribeInstancesCommand({});
  const response = await ec2Client.send(command);
  const instances: EC2Instance[] = [];

  (response.Reservations ?? []).forEach((res: Reservation) => {
    (res.Instances ?? []).forEach((inst: Instance) => {
      instances.push(parseInstance(inst));
    });
  });

  return instances.sort((a, b) => a.name.localeCompare(b.name));
}

export async function startInstance(instanceId: string) {
  const command = new StartInstancesCommand({ InstanceIds: [instanceId] });
  const res = await ec2Client.send(command);
  return res.StartingInstances?.[0];
}

export async function stopInstance(instanceId: string) {
  const command = new StopInstancesCommand({ InstanceIds: [instanceId] });
  const res = await ec2Client.send(command);
  return res.StoppingInstances?.[0];
}

export async function getInstanceStatus(instanceId: string) {
  const command = new DescribeInstanceStatusCommand({
    InstanceIds: [instanceId],
    IncludeAllInstances: true,
  });
  const res = await ec2Client.send(command);
  return res.InstanceStatuses?.[0] ?? null;
}
